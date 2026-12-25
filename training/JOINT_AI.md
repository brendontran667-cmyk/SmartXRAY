# SmartXRAY — Joint AI training and release contract

This is the **training and deployment infrastructure**, not a trained model.
The web client uses general PoseLandmarker as an explicitly labelled fallback until
a separately trained, tested ONNX model is present for a region. A validated
specialist replaces that fallback for its region; manual anchor UI is hidden
when the specialist is loaded. The runtime processes images locally.

## Dataset

Four independent MobileNetV3-Small heatmap models:

| region | points in order |
|---|---|
| elbow | proximal arm axis marker, elbow center, distal forearm axis marker |
| knee | proximal thigh axis marker, knee center, distal lower-leg axis marker |
| ankle | proximal lower-leg axis marker, ankle center, big-toe/forefoot landmark, heel |
| foot | ankle center, heel, big-toe/forefoot landmark |

Use normalized image coordinates **after EXIF orientation**, x and y in [0,1].
For elbow/knee and the proximal ankle marker, annotate the visible axis of the
adjacent segment, choosing the anatomical endpoint if it is visible, otherwise
a reproducibly defined local surface landmark along the axis. The current atlas
fits the segment extent to these anchors; the resulting internal structures
are illustrative and the real anatomical endpoints may be outside the image.
Do not label nonexistent or hidden anatomy as visible. Include negatives
(background, other body parts, obscured target). Use RGB close-ups of real
subjects with varied skin tones, illumination, clothing, occlusion, angle,
distance, devices, motion blur and camera orientation. The 2D landmark models
do not measure depth, vessels, or internal anatomy. Use explicit subject consent
and local storage. Do not commit raw patient media, identities, or metadata.

JSONL examples (illustrative coordinates, not actual samples):

    {"image":"images/sample001.jpg","region":"elbow","split":"train","group":"subject-001","side":"l","points":[[0.23,0.22],[0.51,0.52],[0.79,0.72]]}
    {"image":"images/background001.jpg","region":"elbow","split":"train","group":"background-001","side":null,"points":[]}

Use one of train, val, test. Group by **subject** (and by session if no people)
so correlated frames cannot cross splits. Use the same subject group across
all regions. Trainer rejects duplicate image hashes across splits for a region.
Minimum provisional technical gate per region: train 500 per side and 500
negatives; val and test each 100 per side and 100 negatives. These counts are
minimums, not a claim of statistical or clinical sufficiency. Prefer more
independent subjects and external device/subject test sets. Use a fixed test
set and don't retune after observing test metrics.

Potential supplementary data:
- COCO-WholeBody (https://github.com/jin-s13/COCO-WholeBody) for body & foot
  annotation format and pretraining crops. Check image-specific usage terms;
  cropped full-body photos do not replace genuine close-up test data.
- CMU foot annotations (https://cmu-perceptual-computing-lab.github.io/foot_keypoint_dataset/).
  Check underlying image licenses and acknowledge sources.

## Train locally or on an authorized GPU

Python 3.11. Install compatible PyTorch/torchvision from the official distribution
appropriate to your GPU, then:

    pip install numpy pillow onnx onnxruntime
    python training/joint_ai.py --data /private/path/labels.jsonl --region elbow --out docs/joint-ai
    python training/joint_ai.py --data /private/path/labels.jsonl --region knee --out docs/joint-ai
    python training/joint_ai.py --data /private/path/labels.jsonl --region ankle --out docs/joint-ai
    python training/joint_ai.py --data /private/path/labels.jsonl --region foot --out docs/joint-ai

The training script uses torchvision MobileNetV3-Small pretrained features.
Download approved pretrained weights in the training environment. It selects
a confidence threshold using validation only and evaluates held-out test once.
Technical gate: PCK at 5% of longest image side >=90%, correct full-anchor
recall >=85% per side, precision >=95%, false positive rate <=5%,
with the minimum sample counts above on both val and test. These are
engineering acceptance targets, not reported results or medical accuracy.

The trainer exports ONNX and updates the manifest only after both gates
pass and native ONNX/PyTorch inference parity passes. Keep any earlier working
weights if a new training run fails. No default or random weights are published.

## Browser runtime & deployment

Install ONNX Runtime Web in a controlled local build environment, pin and review
the version (e.g. 1.20.1). Copy the matching dist files into docs/joint-ai/vendor
for self-hosted inference; include ort.min.mjs, supporting .mjs and .wasm files.
See https://onnxruntime.ai/docs/tutorials/web/deploy.html.

Input: image float32 [1,3,192,192], letterbox RGB 128, ImageNet mean/std.
Output: heatmaps float32 [1,2*N,48,48], sigmoid probability, channels ordered
left then right. N = number of region points. The browser decodes peaks,
rejects weak/ambiguous sides and missing points, checks manifest metrics and
SHA-256 checksum, and uses a single-thread WASM inference session.
Only a loaded region model hides the optional manual fallback UI.
When no verified model exists, the page explicitly says so; existing
general-purpose tracking is not represented as specialist AI.

Deploy docs/joint-ai (manifest, ONNX, complete vendor runtime) to the root
joint-ai directory on gh-pages. Test on iPhone Safari/Chrome and Android with
real close-up videos, both cameras, lighting variations and background-only
frames before clinical use. No claim of validated medical localization.

Model manifest schema 1 is generated by the trainer. Do not manually mark
models as technical-validated. A successful gate is not clinical approval.
