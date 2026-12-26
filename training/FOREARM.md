# Direction of the forearm at the wrist

The hand detector gives 21 points of the hand and nothing of the forearm. Close to the camera the elbow is outside the picture. `forearm.js` therefore reads the direction with a small network (143,000 weights, `docs/forearm.bin`) from two things: 28 x 28 cm of the picture around the wrist, turned so that the hand points up, and the 21 points.

## Data

COCO 2017 photos with a wrist and an elbow marked by people, forearm at least 65 pixels long. The hands were found by the same MediaPipe detector that the page uses, and only hands lying at the marked wrist were kept: 8453 hands from the training photos. No photo is part of this repository. Hands from the COCO validation photos (forearm at least 90 pixels) were used only for the results below. A tenth of the training photos was kept apart to follow the training.

`pick.py`, `patches.py`, `train.py` and `export.py` in `forearm/` run in this order (80 epochs, seed 2). They need mediapipe, opencv-python-headless and torch.

## Results

402 enlarged validation photos cut so that the elbow is outside the picture, run through the page's own code. The hand detector found the hand at the marked wrist in 197.

| | with a direction | off by more than 20 degrees | more than 45 |
| --- | --- | --- | --- |
| straight wrist assumed | 197 | 84 | 23 |
| before: MoveNet, then skin edges | 81 | 7 | 4 |
| network | 191 | 2 | 1 |

Median error 3.3 degrees. In the same photos cut so that the elbow is in view, the network was off by more than 20 degrees in 6 of 232 hands. The marks themselves are placed by people and are not exact. From one video picture to the next (28 clips) the direction moved less than the direction of the hand did.

The answer counts only when 70 % of it lies within about 19 degrees; otherwise the page says it does not know. Not measured: real cameras and phones, forearms pointing at the camera.
