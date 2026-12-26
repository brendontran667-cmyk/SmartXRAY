# SmartXRAY

[Trải nghiệm trên GitHub Pages](https://brendontran667-cmyk.github.io/SmartXRAY/)

Trình xem giải phẫu toàn thân 3D bằng Three.js và WebGL 2. Có chế độ X-Ray và khối đặc, hỗ trợ camera, một khuôn mặt và tối đa hai bàn tay. Chỉ dùng cho học tập.

## Chạy và cập nhật

Dùng Node.js 22 trở lên. Dữ liệu đã được đóng gói trong data.js.

    npm ci
    node build.cjs
    python -m http.server 3000 -d docs

Mở http://localhost:3000. Khi thay đổi mã nguồn, chạy lại bước build và commit cả docs/index.html. GitHub Pages dùng nhánh gh-pages, với nội dung của docs ở thư mục gốc.

## Nguồn

Mô hình chọn lọc từ Z-Anatomy và BodyParts3D. Xem [ghi công và giấy phép](License.txt). Mã ứng dụng và mô hình đã chuyển đổi dùng CC BY-SA 4.0.

## Tạo lại dữ liệu 3D

Giải nén Startup.blend từ Z-Anatomy.zip ở phiên bản ghi trong License.txt vào /tmp/z.blend. Dùng Blender 4.3 và Python với numpy, scipy, embreex.

    blender -b -Y -P extract.py
    python pack.py
    node build.cjs

pack.py kiểm tra chiều mặt tam giác bằng thể tích có dấu, làm mịn xương và cơ bằng phép chia nhỏ bề mặt, rồi tính bóng môi trường cho xương. Chế độ đặc hiển thị riêng sọ hoặc não. Đây là mô hình minh họa, chưa được kiểm định lâm sàng.

## Camera AR

Mở trên HTTPS hoặc localhost, bật camera và cấp quyền. Không cần micrô. Mô hình nhận diện được tải cùng tên miền khi bật camera. Video được xử lý cục bộ. Tắt camera để trở về chế độ xoay 3D. Kính có thể theo đầu, theo đầu ngón trỏ hoặc kéo bằng chuột và cảm ứng.

Tỉ lệ dựa trên khoảng cách hai đồng tử giả định 63 mm và vị trí cằm. Dùng các thanh chỉnh để bù sai lệch. Mỗi bàn tay hiển thị 5 xương bàn và 14 đốt ngón từ Z-Anatomy, hướng và độ dài ước tính theo 21 mốc. Không mô phỏng xương cổ tay. Nhãn AR là mốc minh họa.

Tạo lại bones.js bằng blender -b -Y -P extract_hand.py rồi python fingers.py với cùng dữ liệu nguồn. Giữ các tệp docs/wasm, docs/vision_bundle.mjs và docs/*.task khi triển khai.

MediaPipe Tasks Vision 0.10.22-rc.20250304 (Google, Apache 2.0, docs/Apache.txt). Mô hình do Google cung cấp tại
- https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
- https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task

Kiểm thử camera mô phỏng với Chromium và máy chủ cục bộ

    curl -fsSL https://storage.googleapis.com/mediapipe-assets/portrait.jpg -o /tmp/face.jpg
    curl -fsSL https://storage.googleapis.com/mediapipe-assets/right_hands.jpg -o /tmp/hand.jpg
    URL=http://localhost:3000/ node camera-test.cjs

## Căn mặt và biểu cảm

Chọn **Bật camera**, nhìn thẳng, khép miệng và nhấn **Căn theo mặt tôi**. Giữ yên tới khi nút báo đã căn. Tỉ lệ trung tính được tính từ tám mẫu, chỉ lưu trong phiên camera. Có thể bù thêm chiều rộng, chiều cao, độ sâu và độ lệch ở bảng căn chỉnh. Chọn **Kính nửa mặt** nếu muốn so sánh lớp phủ với video.

Khóe mắt, gò má và cằm cung cấp mốc căn chỉnh. Hàm dưới và răng dưới cùng xoay, trượt theo độ mở môi và tín hiệu hàm của MediaPipe. Một số cơ quanh mắt và miệng được biến dạng gần đúng. Mắt, lông mày và đường môi là lớp vẽ theo mốc video. Bật lớp cơ để xem chuyển động cơ. Khi quay quá nghiêng hoặc bị che khuất, kết quả có thể lệch.

Chạy node expression-test.mjs để kiểm tra phép biến đổi hàm, răng, cơ và nháy mắt bằng tín hiệu giả lập.

## Hiệu năng AR

Chạy node lod.mjs sau khi tạo lại data.js để xuất docs/ar.bin. Tệp này chứa chỉ mục tam giác rút gọn bằng meshoptimizer cho camera. Bản xem 3D giữ hình học đầy đủ. Camera dùng hai worker cho mặt và tay nếu trình duyệt hỗ trợ, nếu không sẽ chạy trên luồng chính. Giữ docs/tracker.js và docs/ar.bin khi triển khai.

Ứng dụng hiển thị ảnh camera cùng kết quả của chính khung đó. Khi máy xử lý chậm, video có thể trễ hoặc bỏ khung hình. Tốc độ hiển thị là số khung đã xử lý mỗi giây. Khi căn, giữ mặt nhìn thẳng và khép miệng. Đỉnh sọ được ước tính từ trán. Hướng xương tay dựa trên mặt phẳng lòng bàn tay. Chế độ Kính nửa mặt chỉ hiển thị xương trong vòng tròn. Chọn Toàn bộ để xem cả hai bàn tay ngoài vùng kính.

Chạy node tracking-test.mjs để kiểm tra làm mượt và nhận diện lại bàn tay.

## Não bộ, ngực và bụng

Chọn vùng trong danh sách phía trên bảng điều khiển. Não bộ mở góc nhìn bên, dùng bóng môi trường tính trước theo từng đỉnh. Ở vùng Ngực và bụng, chọn Xem riêng để phóng vừa một nhóm cơ quan hoặc Hiện tất cả để xem vị trí tương đối. Tắt camera trước khi chuyển vùng.

Khi bật camera phần thân, đứng trước camera và để cả hai vai, hai hông trong hình. MediaPipe Pose Landmarker Lite ước tính hướng và tỉ lệ phần thân. Các cơ quan dùng chung tư thế và tỉ lệ, không đo được vị trí thực trong cơ thể, nhịp tim hay nhịp thở. Đây là minh họa học tập, không dùng chẩn đoán.

Dữ liệu bổ sung từ Z-Anatomy cùng nguồn và giấy phép với phần đầu. Sau khi chuẩn bị /tmp/z.blend, chạy blender -b -Y -P extract_body.py rồi python body_pack.py để tạo docs/body.bin. Dùng node lod.mjs và node build.cjs sau khi chạy pack.py. Phục vụ toàn bộ docs qua HTTP, gồm head.bin, body.bin và pose.task.

Mô hình tư thế của Google https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task

Kiểm thử phần thân trên localhost:3100 với Chromium

    curl -fsSL https://storage.googleapis.com/mediapipe-assets/pose.jpg -o /tmp/pose.jpg
    node body-test.cjs

## Tối ưu hiển thị

Chạy node lod.mjs rồi node build.cjs khi thay đổi lưới. Bản dựng tạo docs/preview.bin từ các chỉ mục rút gọn và pháp tuyến của lưới chi tiết. Camera, X-Ray và thao tác xoay dùng bản nhẹ. Sau khi dừng ở chế độ khối đặc của đầu hoặc não, ứng dụng tải head.bin để dựng bề mặt chi tiết. Phần thân dùng body.bin riêng. Tốc độ nhận diện điều chỉnh độ phân giải ảnh đầu vào từ 512 đến 720 pixel theo cạnh dài với nguồn đủ lớn.

Với máy chủ ở cổng 3100, node bench.cjs đo thời gian đến khi bộ chọn được bật và thời gian 12 nhịp requestAnimationFrame khi tự xoay trong Chromium dùng SwiftShader. Đây là phép thử hồi quy, không phải FPS camera.

## Mạch máu và thần kinh

Chọn Động mạch (đỏ), Tĩnh mạch (xanh) hoặc Dây thần kinh (vàng). Trong X-Ray, các lớp này được đưa lên trước để dễ đọc các nhánh sâu. Khối đặc giữ che khuất theo chiều sâu. Chọn Xem riêng hoặc Ẩn mô hình nền để tách lớp. Nhập một phần tên tiếng Anh rồi chọn cấu trúc trong danh sách. P và T chỉ bên phải và trái của mô hình. Chạm để đọc tên trong chế độ 3D khi bật chú thích.

Tạo lại từ cùng tệp Z-Anatomy bằng blender -b -Y -P networks.py rồi python pack_networks.py. Hai tệp head-net.bin và torso-net.bin chỉ tải khi cần. Tên và hình học được chọn theo tên trong nguồn và giới hạn không gian, bao gồm các đoạn bị cắt ở ranh giới vùng. Số đếm là số mục của từng vùng, có thể bao gồm hai bên và các đoạn cùng cấu trúc. Lớp xanh bao gồm các xoang tĩnh mạch. Không thể hiện tất cả mao mạch hoặc mọi nhánh thần kinh. Camera chỉ ghép mô hình chung theo tư thế đầu hoặc thân, không đo mạch máu cá nhân.

## Căn phần thân

Bật camera ở vùng Ngực và bụng. Giữ cả hai vai và hông trong ảnh. Bật Mốc vai và hông để kiểm tra bốn điểm do MediaPipe nhận diện. Kéo lớp phủ để dịch vị trí. Chiều rộng, chiều dài, chiều sâu và độ dịch được lưu trong localStorage của trình duyệt, không lưu hình ảnh. Chọn Đặt lại vị trí và kích thước để trở về giá trị gốc. Tỉ lệ được ước tính theo các mốc xương cánh tay và đùi của mô hình. Lớp phủ không đo được vị trí nội tạng thực tế.

Chạy node torso-test.cjs với ảnh /tmp/pose.jpg và máy chủ kiểm thử như trên.

## Giao diện 3D Archtech

Logo ngang do 3D Archtech cung cấp, giữ nguyên tệp PNG. Màu chủ đạo lấy từ vector.svg của thương hiệu. Logo và nhãn hiệu thuộc chủ sở hữu tương ứng, không thuộc giấy phép của mô hình giải phẫu. Mắt và lông mày, Viền môi mặc định tắt. Bật từng lớp trong Camera trực tiếp khi cần.

## Toàn thân

Chọn Toàn thân để tải thêm mô hình xương và cơ từ đầu đến bàn chân. 12 chế độ xem theo nhóm và 29 lớp cho phép tách riêng từng vùng. Chuyển vùng sẽ dừng camera. Bật lại camera và giữ người trong khung hình từ đầu đến chân để theo dõi tư thế. Mô hình dựa trên một bộ dữ liệu giải phẫu chung. MediaPipe ước tính vị trí các khớp, các đoạn chi có thể bị ẩn khi khuất. Bàn tay và bàn chân chuyển động theo khối. Muốn xem từng ngón tay, chọn Đầu và tay. Chọn hệ mạch hoặc thần kinh để xem các nhánh ở đầu, thân và chi.

Để tạo lại dữ liệu, đặt tệp Z-Anatomy ở /tmp/z.blend và tạo docs/body.bin trước, sau đó chạy các lệnh sau.

    pip install bpy numpy scipy embreex fast-simplification
    python3 extract_full.py
    python3 pack_full.py
    node full-lod.mjs
    node build.cjs

Tạo lại full-ar.bin sau mỗi lần thay đổi body.bin hoặc full.bin để chỉ số tam giác khớp với tọa độ đỉnh. Kiểm tra bằng node full-test.cjs với ảnh tư thế /tmp/pose.jpg và máy chủ cục bộ ở cổng 3100.

## Tỷ lệ cơ thể và khớp

Camera đo tương quan hai vai và hai hông trong mỗi khung hình. Mô hình nội suy hai trục ngang theo chiều cao thân, làm mượt theo thời gian và giới hạn mức biến dạng khi có điểm đo bất thường. Vị trí hai tai và mũi giúp căn đầu trong chế độ toàn thân. Chạy `node fit-test.mjs` để kiểm tra các trường hợp giả lập.

Chọn Toàn thân, Khớp gối, rồi chọn bên trái hoặc phải theo phía giải phẫu của mô hình. Sụn chêm có màu xanh và dây chằng có màu vàng. Các mô liên kết bám theo đoạn chi gần nhất. Ứng dụng không mô phỏng lực căng dây chằng.

## Tra cứu và soi từng vùng

Trong Toàn thân, chọn hệ rồi lọc vùng, nhập tên tiếng Anh hoặc từ khóa tiếng Việt có hoặc không dấu. Danh mục tiếng Việt gồm các từ khóa thường gặp và chưa phải bản dịch đầy đủ. Mục tìm xương, cơ và nội tạng cho phép chọn trực tiếp cấu trúc. T và P là phía giải phẫu trái và phải.

Tạo lại full-net.bin bằng networks.py trong Blender rồi chạy python3 full_network.py. Tệp này chứa các đối tượng được phân nhóm theo tên trong Z-Anatomy. Số mục không đại diện cho số mạch riêng biệt. Mỗi đoạn được gán vùng theo vị trí gần đúng, có thể lệch hoặc hở tại khớp khi cử động. Sơ đồ mao mạch minh họa vi tuần hoàn, không phải dữ liệu từ atlas.

Khi thiếu mốc vai hoặc hông, hệ thống thử căn theo một cặp mốc nhìn thấy. Cần có đủ ngữ cảnh cho MediaPipe nhận ra đoạn cơ thể. Chỉ nên dùng để minh họa giải phẫu. Không dùng lớp phủ để khám xác định bệnh, định vị mạch hoặc hướng dẫn thủ thuật.

## Quét tự do

Chọn Quét tự do tại màn hình chọn khoa hoặc trong bảng điều khiển. Chế độ này mở camera và vẽ mô hình giải phẫu mà không cần nhận diện khớp. Chọn vùng, kéo mô hình, dùng hai ngón hoặc con lăn để phóng to rồi chỉnh góc và độ đậm. Khi bật Di chuyển kính soi, thao tác kéo di chuyển kính trên mô hình đã căn. Tắt tùy chọn này để di chuyển mô hình. Khi thay đổi vị trí người hay camera, cần căn lại. Đây là phép ghép hình thủ công phục vụ minh họa, không dùng để xác định cấu trúc giải phẫu của người trước camera.

Chạy node scan-test.cjs khi đang phục vụ docs trên cổng 3100 để kiểm tra với luồng video trống.

## Bám chuyển động

Chế độ tự động tách hai nhịp. AI nhận diện chạy theo tốc độ của thiết bị trong worker, còn video và mô hình được vẽ theo từng khung hình camera trên trình duyệt hỗ trợ requestVideoFrameCallback. stabilizer.js nối hai nhịp này.

- Mỗi mốc giữ các lần nhận diện gần nhất kèm thời điểm. Vị trí vẽ được đọc từ một đường thẳng khớp với các lần nhận diện quanh thời điểm của khung hình: rộng khi đứng yên để lọc rung, hẹp khi di chuyển để bám sát.
- Hình camera được trễ một số khung cố định, tối đa khoảng 170 ms, sao cho mỗi khung nằm giữa hai lần nhận diện. Nhờ vậy ứng dụng không phải đoán trước vị trí rồi sửa lại, vốn là nguyên nhân chính làm mô hình giật. Đếm theo khung thay vì mili giây giúp không lặp hoặc bỏ khung.
- Bàn tay được nhận hoặc bỏ cả bàn, không xét từng ngón, nên ngón tay không bị kéo dài khi vẫy nhanh.
- Khi mất dấu, giữ mô hình từ 0,45 đến 0,85 giây tùy tốc độ AI, sau đó mờ dần trong 0,35 giây rồi ẩn. Dòng trạng thái báo Đang tìm, Đang bám hoặc Tạm mất dấu.
- Bỏ qua một mốc nhảy bất thường, và giữ đúng bên trái phải khi AI đổi nhầm trong thời gian ngắn.
- Khi vung nhanh, bàn tay bị nhòe và bộ nhận diện bàn tay mất dấu. MoveNet vẫn thấy cổ tay, nên hình dạng bàn tay thấy lần cuối đi theo cổ tay tối đa 1,2 giây (handTracker trong stabilizer.js, handSkeleton trong skeleton.js). Khi thấy đủ hai cổ tay, bàn tay ở xa cả hai bị bỏ qua. Máy cần hơn 90 ms cho MoveNet thì tắt phần này, và bàn tay mất dấu giữa lúc di chuyển sẽ mờ đi nhanh.
- Khi đá hoặc vung nhanh, AI có thể đặt cả hai chân hoặc hai tay lên cùng một bên. Bên bị nhảy sang được ẩn cả đoạn cho tới khi thấy lại, thay vì bay ngang qua người.
- Góc xoay của thân đi theo tốc độ xoay đo được (turnFollower trong torso.js), và phần ở phía xa hiện dần (easeSides trong full.js).

- AI bắt đầu bằng bộ xử lý thường. Nếu máy có card đồ họa, ứng dụng thử thêm trên card trong worker thứ hai với cùng khung hình, và chỉ chuyển sang khi kết quả khớp và nhanh hơn ít nhất 25%.
- Tư thế dùng MediaPipe Pose Landmarker Full (docs/pose-full.task) vì bản Lite rung mạnh khi chỉ thấy nửa người trên. Máy cần hơn 130 ms cho mỗi khung sẽ tự chuyển về bản Lite (docs/pose.task). Nguồn: https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task
- Vùng Bàn tay và vùng Cổ tay bám cùng lúc hai bàn tay, mỗi tay giữ danh tính và bên trái phải riêng.

Để đo trên thiết bị thật, mở trang với ?measure ở cuối địa chỉ rồi chọn một vùng. Bảng nhỏ cho biết số hình mỗi giây, thời gian AI và độ trễ. Nút Tải báo cáo đo lưu thời gian và tọa độ khớp của phút gần nhất, không lưu hình ảnh và không gửi đi đâu.

Kiểm tra logic bằng node stabilizer-test.mjs. Khi đang phục vụ docs trên cổng 3100, chạy node stability-test.cjs để đo số lần chớp tắt, độ rung và độ lệch với bộ nhận diện giả lập có nhiễu. Đặt URL để đo bản dựng khác, LATENCY để giả lập máy chậm và REPORT=1 để chỉ in số liệu. Đây không phải số đo trên điện thoại thật.

Trong Quét tự do, căn mô hình, bật kính soi và đặt kính lên vùng có họa tiết ổn định trước khi bật Bám vùng ảnh đã căn. Nếu tắt kính, vùng bám ban đầu ở giữa màn hình. Theo dõi 2D ước tính dịch chuyển, xoay và tỷ lệ. Khi mất dấu, mô hình dừng ở vị trí cuối. Căn lại và bật lại công tắc. Vải, bóng đổ và vật che có thể làm sai vị trí. Không dùng để xác định vị trí giải phẫu thực tế.

## Đai vai và khung chậu

Vùng Vai hiển thị xương đòn, xương bả vai và xương cánh tay. Vùng Hông hiển thị xương chậu, xương cùng cụt và xương đùi. Khi thấy đủ hai bên, cặp vai hoặc cặp hông quyết định vị trí và tỉ lệ. Khi chỉ thấy một bên, chỉ bên đó được vẽ, với giả định thân người thẳng đứng. Khi khuỷu hoặc gối ở ngoài khung hình, xương cánh tay hoặc xương đùi được vẽ theo tư thế nghỉ của atlas, nên hướng xương lúc đó chỉ là ước tính. Đưa khuỷu hoặc gối vào khung để bám đúng hướng.

Lớp Cơ có thêm cơ ngực, cơ thang ở vùng Vai và cơ mông ở vùng Hông. Động mạch, tĩnh mạch và thần kinh của phần thân được vẽ ở các vùng Vai, Hông và Cột sống. Các vùng Cánh tay, Cẳng tay, Đùi và Cẳng chân không vẽ dây chằng, vì các xương mà dây chằng bám vào không có trong vùng đó. Xem dây chằng ở vùng khớp tương ứng.

Bàn tay và cổ tay, bàn chân và cổ chân là bốn vùng riêng:

- Bàn tay: xương cổ tay, xương đốt bàn, các ngón, cơ, gân và dây chằng của bàn tay.
- Cổ tay: đầu dưới xương quay và xương trụ, tám xương cổ tay, xương đốt bàn, dây chằng cổ tay, gân và cơ đi qua khớp. Không có các ngón.
- Cổ chân: đầu dưới xương chày và xương mác, xương sên, xương gót và phần bàn chân gần khớp.
- Bàn chân: toàn bộ bàn chân, không có cẳng chân, thêm phần gân từ cẳng chân đi xuống.

Nguồn gộp chung dây chằng cổ chân và bàn chân. full.js tách sáu dây chằng nối cẳng chân với bàn chân thành lớp ankle, phần còn lại thành footL.

Bộ nhận diện bàn tay không cho biết hướng cẳng tay. Vùng Cổ tay lấy hướng này theo thứ tự: một mạng nhỏ đọc phần ảnh quanh cổ tay, kể cả khi có tay áo hoặc cổ tay gập (forearm.js, `docs/forearm.bin`, cách huấn luyện và kết quả trong `training/FOREARM.md`), rồi khuỷu tay do MoveNet thấy. Trong lúc mạng chưa tải xong, đường viền da quanh cổ tay thay cho mạng. Khi không cách nào đủ chắc chắn, hướng chỉ là phỏng đoán theo xương đốt bàn III và hay sai, nên cẳng tay mờ đi, chỉ còn mặt khớp của xương quay và xương trụ. forearmPose trong full.js xoay cẳng tay quanh khớp cổ tay, còn cơ, gân, mạch và dây chằng uốn theo. Kiểm tra bằng node wrist-test.mjs, và node hand-skin-test.mjs cho cơ và gân bám theo bàn tay.

Tự quay chân mình từ trên xuống thì trong ảnh ngón chân hướng lên, đầu gối ở mép dưới. Cả hai bộ nhận diện chỉ quen người đứng thẳng nên không thấy gì hoặc đặt sai. Ở vùng Cổ chân và vùng Bàn chân, khi không thấy chân nào đứng thẳng, skeleton.js cho MoveNet xem ảnh xoay nửa vòng để lấy hai cổ chân, rồi foot.js đọc hình bàn chân từ màu khác với nền nhà: hướng, chiều dài, bề rộng, từ đó ra đầu ngón cái, ngón út và cỡ xương. Bàn chân không rõ, không đúng tỉ lệ hoặc hai chân chênh cỡ quá nhiều thì được ẩn. Bên trái và phải lấy theo MoveNet, nên bắt chéo chân có thể nhầm. Kiểm tra bằng `node foot-test.mjs`.

Mỗi vùng giữ một số cố định trong trauma.js (data-i trên thẻ, tên ảnh region*.webp). Thứ tự thẻ nằm riêng trong cards.

## Cột sống bám theo cơ thể

Cột sống không còn là một khối thẳng. Đường giữa cong theo trục vai và trục hông, và đốt cổ trên cùng được kéo về đúng dưới nền sọ theo vị trí hai tai. Khi hông ở ngoài khung, hướng thân lấy từ phương thẳng đứng, hướng cổ và trục vai, nên một bên vai nhô cao không làm cột sống lệch hẳn sang bên. Góc xoay của thân được giới hạn theo tỉ lệ dài và rộng, vì độ sâu do AI ước tính thường quá lớn.

Mốc vai của MediaPipe nằm vào phía trong khớp vai. Mô hình đưa khớp vai ra ngoài 17 mm theo tỉ lệ cơ thể. Con số này được ước lượng từ ảnh của một người, chưa kiểm chứng trên nhiều vóc dáng.

Camera không thấy cột sống. Vị trí từng đốt là ước tính từ tai, vai và hông.

## Tự co giãn theo cơ thể

sizing.js giữ một tỉ lệ cơ thể chung cho mọi bộ phận, lấy từ các đoạn dài nhất nhìn thấy, vì khi xoay người hay chĩa tay về camera thì các đoạn chỉ có thể trông ngắn đi. Phần bị ngắn trên ảnh được hiểu là hướng về phía camera, nên xương quay trong không gian thay vì bị ép dẹt.

outline.js đọc đường viền người từ mặt nạ của MediaPipe Pose do docs/tracker.js gửi về, theo các khớp đã ghép ở skeleton.js. Nó đo khoảng cách từ trục mỗi đoạn chi tới hai mép, và bề rộng cổ. Từ đó mô hình chỉnh độ dày của cơ và đưa xương về giữa chi. Độ dày là ước lượng chậm, chỉ học khi đoạn chi nhìn rõ và gần song song với ảnh. Khi hai đùi dính nhau, tay áp sát thân hoặc quần áo rộng, số đo có thể thiếu hoặc sai và mô hình giữ giá trị đã học. Nếu worker không chạy được, mô hình dùng độ dày chuẩn của atlas.

Khi thay đổi docs/tracker.js hoặc docs/outline.js, tăng số phiên bản trong tracking.js. Kiểm tra bằng node outline-test.mjs.

## Khi xoay ngang người

Khi người dùng đứng nghiêng, hai vai (hoặc hai hông) gần như chồng lên nhau trên ảnh. Độ dốc của đoạn nối rất ngắn này không còn cho biết hướng thẳng đứng, nên torso.js lấy hướng đứng từ cổ và phương thẳng đứng, còn góc xoay lấy từ bề rộng bị thiếu so với kích cỡ cơ thể đã biết. Độ sâu của MediaPipe chỉ dùng để biết bên nào ở phía trước.

settle trong sizing.js kéo hai khớp lại gần nhau khi gần nghiêng hẳn, vì lúc đó bộ nhận diện chỉ đoán vị trí từng bên. farSide trong full.js làm mờ vai, tay và chân ở phía bị thân che. Tay hoặc chân đưa ra khỏi thân vẫn hiện rõ, và khi chọn riêng một bên thì bên đó không bị mờ. Kiểm tra bằng node fit-test.mjs.

Khi hai hông nằm trong khung hình, cột sống đi theo đường nối giữa hai vai và giữa hai hông. Khi hông ra khỏi khung, hướng cuối cùng được nhớ thêm vài giây. sizing.js nhớ bên nào đang ở phía trước để mô hình không quay ngược khi bộ nhận diện nhầm trước sau trong chốc lát. trunkGlide trong torso.js biến các thay đổi đột ngột của phép khớp thành một chuyển động ngắn, còn chuyển động bình thường không bị trễ.

## Vai theo đường viền cơ thể

Khớp vai do bộ nhận diện trả về thường thấp hơn vai thật. docs/outline.js đọc mép trên của cơ thể và mép ngoài của vai từ mặt nạ người. sizing.js đổi chúng thành độ nâng tại bốn vị trí từ cổ ra mỏm cùng vai và bề rộng của từng vai, rồi torso.js nâng xương đòn, xương bả vai và cơ thang theo. Số đo chỉ được học khi người dùng quay mặt về camera và được giữ lại khi xoay ngang. Tóc dài, cổ áo hoặc áo rộng có thể làm số đo sai.

Các cơ bám trên xương bả vai ở yên theo xương đó, chỉ đầu bám vào xương cánh tay quay theo tay. upright trong sizing.js loại bỏ kết quả có vai thấp hơn hông hoặc đầu thấp hơn vai, giữ tư thế đúng gần nhất tối đa 0,7 giây rồi ẩn mô hình. Các vùng chân không áp dụng điều kiện này. Kiểm tra bằng node outline-test.mjs.

## Thanh công cụ

Màn hình camera chỉ có tên vùng cùng nút quay lại ở góc trái, bốn nút (kính lúp, chụp, đổi camera, ẩn công cụ) ở góc phải và một thanh công cụ: mép phải trên máy tính, dưới cùng trên điện thoại cầm dọc. Bấm một công cụ để mở bảng của nó, bấm lần nữa để đóng. Mỗi lúc chỉ mở một bảng.

- Lớp: bốn tab Xương (xương, dây chằng), Cơ (cơ, gân), Mạch máu (động mạch, tĩnh mạch, mao mạch), Thần kinh. Chấm xanh cho biết tab có lớp đang bật.
- Hiển thị: X-ray hoặc Chân thật, độ sáng, độ đậm, chú thích.
- Cơ thể: dáng xương, AI 3D.
- Cử động: giải thích cử động, cơ thể hoạt động theo cử động.
- Tình huống: ca lâm sàng để học.

toolbar.js giữ mọi vị trí trên màn hình. Phần mới không tự đặt vị trí mà dùng:

- `pages` trong trauma.js: nội dung từng công cụ. Công cụ chưa có nội dung (`cases`) không hiện.
- `showCard(tên, phần tử, khiĐóng)` và `hideCard()`: một thẻ nội dung, bên trái trên máy tính, phía trên thanh công cụ trên điện thoại.
- `showStrip(phần tử)` và `hideStrip()`: một thanh thấp ở cạnh dưới, dành cho kính lúp.
- `readout(chữ)`: một hoặc hai dòng ngắn ở giữa phía trên.
- `free`: khoảng đã bị chiếm ở mỗi mép, labels.js dùng để đặt chú thích.
- `setLayers(danh sách số lớp)` và `openRegion(số vùng)` trong trauma.js: đổi lớp và vùng từ phần khác.

Kiểm tra bằng node panel-test.cjs.

## Thẻ kiến thức và giải thích cử động

**Chạm** (hoặc bấm chuột) vào một cơ để mở thẻ: nguyên ủy, bám tận, động tác, thần kinh, mạch nuôi. Cơ đó, xương có nguyên ủy (cam), xương bám tận (xanh), thần kinh và mạch của nó sáng lên, phần còn lại mờ đi, chỉ các tên liên quan hiện ra. Chạm vào xương, mạch hoặc thần kinh thì thẻ liệt kê các cơ liên quan, bấm vào tên cơ để đi tiếp. Đóng thẻ hoặc chạm ra ngoài để trở lại. Các lớp đang bật không bị thay đổi.

- `knowledge.js`: dữ liệu của 122 cơ, soạn theo giáo trình giải phẫu và đối chiếu với bảng cơ của Texas Tech University HSC (anatomy.ttuhscep.edu/anatomytables). `knowledge-test.mjs` kiểm tra mọi cơ của atlas đều có mục và mọi xương, mạch, thần kinh được nhắc tới đều có thật trong atlas.
- `cards.js`: nội dung thẻ. `labels.js` (`pick`) tìm cấu trúc dưới ngón tay.
- `focus.js`: làm sáng và làm mờ. `setFocus([{name,side,role}])` bật, `setFocus(null)` tắt, `onFocusEnd(fn)` báo khi thẻ đóng. `setTint` chỉ tô màu, không làm mờ. Vai trò và màu ở `roles`, `colors`.

**Giải thích cử động** hiện một dòng phía trên màn hình: tên động tác, góc khớp so với tầm bình thường, cơ chủ vận. Thẻ công cụ Cử động có thêm cơ đối vận, kiểu co cơ, nút tắt và nút tô màu hai nhóm cơ.

- `movements.js`: tên động tác, tầm bình thường (AAOS) và các nhóm cơ. `movement.js`: chọn động tác đang diễn ra.
- Góc khớp là số đo từ camera, làm tròn 5°. Việc nhóm cơ nào đang chống lại trọng lực là ước tính từ mô hình tải ở `living.js`, không phải đo điện cơ.
- Động tác chỉ được gọi tên khi khớp đã đổi đủ nhiều (10 đến 35° tùy khớp), và một tên được giữ ít nhất 1,5 giây để kịp đọc. Các ngưỡng này chọn trên đoạn quay thật.

Giới hạn: nội dung đã được AI rà soát (xem Rà soát nội dung y khoa), chưa có nhà giải phẫu duyệt. Không giải thích cử động của đầu, cổ và cột sống. Tay đưa ra trước hoặc sau dưới 30°, cổ chân nhìn từ phía trước và cử động nhỏ của ngón tay không được gọi tên vì camera đo không đủ chính xác. Atlas không có thần kinh mông dưới, nên thẻ cơ mông lớn chỉ ghi tên thần kinh này mà không làm sáng được. Chưa thử trên camera, MacBook hay iPhone thật.

Kiểm tra: `node knowledge-test.mjs`, `node movement-test.mjs`, `node cards-test.cjs`.

## Theo dõi tầm vận động

Trong Phòng khám, mục Đo tầm vận động lưu từng bệnh nhân với góc vai (dạng, gấp, duỗi), khuỷu và gối (gấp, duỗi) ở mỗi lần khám và vẽ biểu đồ. Bấm Đo hôm nay, ứng dụng nhắc cách đứng, đọc góc trực tiếp và tự chụp khi bệnh nhân giữ yên khoảng 1,7 giây ở mức tối đa. Bác sĩ xem lại ba điểm trên ảnh, kéo điểm nếu lệch, rồi lưu. Bên lành chỉ cần đo một lần. Khi AI không thấy khớp, ví dụ bệnh nhân nằm, vẫn chụp và đặt ba điểm bằng tay được.

- Góc được đọc trên mặt phẳng ảnh như đặt thước đo góc lên ảnh, không dùng độ sâu của camera vì quá nhiễu. Vì vậy người được đo phải đứng nghiêng, riêng dạng vai thì đứng thẳng mặt. `read` trong `range-math.js` kiểm tra hướng đứng qua bề rộng hai vai so với thân và hướng mũi. Góc vai tính theo trục thân, không theo phương thẳng đứng. Lệch hướng 25° làm góc gấp vai sai tối đa 5° trên người que giả lập.
- Duỗi khuỷu và duỗi gối ghi số độ còn thiếu, 0° là thẳng hẳn. Không phân biệt được duỗi quá mức. Không đo được xoay vai và sấp ngửa cẳng tay.
- Mức bình thường lấy từ `movements.js` (AAOS). Kết quả Tự làm và Có người trợ giúp được giữ riêng và không nối chung một đường.

**Độ chính xác.** So góc tính từ khớp MoveNet với góc tính từ khớp do người đánh dấu trên 684 người trong ảnh COCO val2017 (thunder, chỉ các khớp AI thấy đủ rõ):

| Góc | Số góc | Lệch trung vị | Lệch hơn 10° |
|---|---|---|---|
| Vai | 642 | 3,3° | 9% |
| Khuỷu | 487 | 4,1° | 13% |
| Gối | 520 | 3,7° | 13% |

Bản lightning dùng trên máy chậm: 3,8 đến 4,7° và 14 đến 18%. Với gối gập và tay đưa cao hơn 90°, khoảng một phần tư số góc lệch hơn 10°. Số này chỉ nói AI đặt điểm giống người đến đâu trên ảnh, không phải so với thước đo góc trên bệnh nhân. Một nghiên cứu trên 52 người khỏe so MoveNet qua điện thoại với thước đo góc: lệch trung bình dưới 4°, sai số RMSE đa số dưới 10° ở vai nhưng khoảng 25° khi gấp khuỷu (Sensors 2024, PMC11679233). Vì vậy bước xem lại ảnh là bắt buộc, và thay đổi dưới 10° (`ERROR`) được ghi là còn trong sai số. Ngưỡng 10° là lựa chọn của chúng tôi từ các số trên.

**Dữ liệu.** Chỉ nằm trong localStorage của trình duyệt, không có mật khẩu, không gửi đi đâu, ảnh không được lưu. Safari có thể tự xóa khi lâu không mở trang, nên có nút Lưu bản sao và Nhập bản sao (tệp JSON; nhập không ghi đè số đo đang có).

- `range-math.js`: động tác, cách đọc góc, lúc tự chụp, thứ tự đo, câu nhận xét. `range-store.js`: lưu. `range-chart.js`: biểu đồ. `range.js` và `docs/range.css`: giao diện.
- `frames.js`: `watch.frame` nhận từng hình camera cùng các khớp, dùng được cho phần khác.
- Chưa thử với bệnh nhân, camera, MacBook hay iPhone thật. Chỉ dùng để học và nghiên cứu.
- Kiểm tra: `node range-test.mjs`, `node range-ui-test.cjs`.

## Bài tập phục hồi chức năng

Trong Phòng khám, mục Bài tập có 50 bài để bác sĩ hoặc kỹ thuật viên chọn cho bệnh nhân: vai 12, khuỷu và cẳng tay 4, cổ tay và bàn tay 7, cổ 3, lưng và thân 5, hông 4, gối 7, cổ chân và bàn chân 5, thăng bằng 3. Tìm theo tên, vùng, mục tiêu; mỗi bài có hình chuyển động, cách tập, lỗi hay gặp, lưu ý trước khi kê, liều và đường dẫn nguồn. Bác sĩ chọn bên, chỉnh liều, ghi lời dặn, in hoặc lưu PDF, rồi cho bệnh nhân tập ngay trên màn hình. Buổi tập lưu số lần và mức đau 0 đến 10. App không tự kê bài.

**Nguồn và phần của chúng tôi.** Cách tập và liều lấy từ các chương trình tập công khai: AAOS OrthoInfo, bệnh viện NHS (Leicester, Cambridge, West Herts), Kaiser Permanente, Ealing (`sources` trong `exercises.js`). Phần do AI đặt ra: chọn 50 bài này, lời dịch, hình vẽ, liều ở giữa khi nguồn cho một khoảng (`own` là liều không có trong nguồn), góc đích của camera, và phần lưu ý khi chấn thương hoặc sau mổ (kiến thức chung). Mốc đau quá 3 giờ lấy từ bản hướng dẫn cũ của Bộ Y tế. Bản mới (Quyết định 3553, 3554, 3555/QĐ-BYT năm 2025) chưa được đọc. **Chưa có bác sĩ duyệt.**

**Camera đếm.** 11 bài có góc khớp đọc được trên ảnh (`cam`) được camera đếm: một lần tính khi góc tới đích, giữ đủ lâu nếu cần, rồi trở về. Khi bệnh nhân đứng sai hướng hoặc khuất khớp, app nhắc và không đếm. Các bài còn lại bấm từng lần hoặc theo đồng hồ.

Thử trên 36 đoạn phim người tập (squat và nâng tay trước) của tập RepCountA, dùng khớp MoveNet: chỉ 5 đoạn quay đúng hướng nghiêng trong hơn 60% thời gian. Ở bên người gần camera, cả 5 lệch tối đa 1 lần so với số người đếm (2, 32, 4, 6, 3 lần; app đếm 3, 32, 3, 6, 3). Các đoạn còn lại quay thẳng mặt, chéo hoặc không thấy đủ khớp, nên app bỏ qua phần lớn các lần đó. Mẫu này nhỏ, là người khỏe, và 9 bài camera khác chưa được thử trên người thật. Phim không nằm trong repo vì giấy phép không rõ.

- `exercises.js`: dữ liệu, thêm bài mới ở đây. `exercise-figure.js`: hình vẽ từ góc các khớp. `exercise-math.js`: đếm, liều, dữ liệu lưu. `exercise.js` và `docs/exercise.css`: giao diện. `sound.js`: giọng nói và tiếng bíp, dùng chung với đo tầm vận động.
- Đơn và buổi tập nằm trên hồ sơ bệnh nhân của Theo dõi tầm vận động (`plan`, `sessions`), nên xóa, lưu bản sao và nhập bản sao dùng chung.
- Chưa thử với bệnh nhân, camera, MacBook hay iPhone thật.
- Kiểm tra: `node exercise-test.mjs`, `node exercise-ui-test.cjs`.

## Kính lúp X-ray

Nút kính lúp ở góc trên bên phải bật một vòng tròn di chuyển được trên người. Ngoài vòng là hình camera, trong vòng là giải phẫu tại chỗ đó. Kính dùng được ở cả 13 vùng.

- Di chuyển: rê chuột, hoặc kéo một ngón. Chạm ngoài vòng thì kính tới chỗ đó. Khi chuột rời đi để bấm nút, kính trở lại chỗ chuột vừa dừng.
- Đổi cỡ: lăn chuột hoặc chụm hai ngón. Shift và lăn chuột đổi độ sâu.
- Độ sâu: Da, Cơ nông, Cơ sâu, Mạch và thần kinh, Xương. Giữa hai nấc, lớp phía trên tan dần.
- Hiện tên: tên cấu trúc ở chấm giữa. Chạm vào giữa hoặc vào tên để mở thẻ kiến thức. Tắt đi để đặt câu hỏi.
- Ghim kính: kính bám vào điểm gần tâm nhất trên mô hình, đi theo cơ thể và lớn nhỏ theo khoảng cách. Kéo kính đang ghim thì nó ghim lại ở chỗ mới.
- So sánh lớp: ngoài kính hiện các lớp đang bật trong công cụ Lớp, ví dụ cơ ở ngoài và xương ở trong.

Kính không đổi các lớp đang bật. Mở một tình huống lâm sàng thì kính tắt.

- `lens.js`: trạng thái, danh sách cơ nông, phần chung cho shader. `focus.js` ghi độ sâu của từng cấu trúc vào cùng ảnh nhỏ với vai trò (vai trò + 16 lần độ sâu) và bỏ các điểm ảnh ngoài vòng. Khi không so sánh, chỉ ô vuông quanh kính được vẽ.
- `lens-view.js`: vòng, cử chỉ, ghim, tên. Thanh điều khiển nằm ở `showStrip` của toolbar.js.
- Nông và sâu theo nhóm cơ quen dùng trong giáo trình. Đó là quy ước: cơ gấp các ngón nông được xếp vào lớp nông để thấy cơ gấp các ngón sâu, và mọi cơ không có trong danh sách là cơ sâu.
- Giới hạn: ngoài phần cơ thể của vùng đang chọn thì trong kính không có gì. Khi thấy hai bàn tay, tên và ghim chỉ dùng được với một bàn tay. Chưa điều khiển được bằng bàn tay thật trước camera. Chưa thử trên camera, MacBook hay iPhone thật.
- Kiểm tra: `node lens-test.mjs`, `node lens-test.cjs`.

## Tình huống lâm sàng

Công cụ Tình huống có 79 ca giả định cho sinh viên và giảng viên: thần kinh 22, đám rối và rễ thần kinh 8, dây chằng và sụn 11, gân và cơ 11, gãy xương và trật khớp 23, mạch máu và chèn ép khoang 4. Danh sách, ô tìm và "Ca bí ẩn" chỉ dùng các ca của vùng đang xem: vùng có chỗ tổn thương (`at`) hoặc vùng thấy ảnh hưởng (`region`). Mở một ca thì ứng dụng tô đỏ cấu trúc bị tổn thương, tô xám các cơ mất chức năng, đặt vòng đỏ ở chỗ tổn thương và vẽ đường gãy nếu là gãy xương. Thẻ của ca ghi diễn biến, động tác làm thử trước camera, dấu hiệu, cách khám, một câu hỏi và bài đọc thêm. "Ca bí ẩn" chỉ cho biết triệu chứng, người học chọn một trong tối đa bốn chẩn đoán rồi mới thấy mô hình.

- cases.js: dữ liệu của mọi ca, thêm ca mới ở đây. Đầu tệp giải thích từng trường. Tên cấu trúc là tên trong atlas, tọa độ là mm của bên trái.
- cases-panel.js: danh sách và thẻ. wound.js: vòng đỏ bám theo mô hình. Màu và đường gãy: focus.js và surface.js.
- Giới hạn: nội dung là kiến thức giáo khoa phổ biến, đã được AI rà soát, chưa được bác sĩ duyệt. Mô hình không biến dạng theo bệnh: xương gãy không di lệch, bàn tay không tự rủ, vùng mất cảm giác chỉ ghi bằng chữ. Atlas không có rễ thắt lưng cùng, nên các ca L4, L5, S1 đánh dấu ở đĩa đệm.
- Kiểm tra: `node cases-test.mjs` đối chiếu với atlas và với thần kinh chi phối trong knowledge.js. `node cases-ui-test.cjs` thử danh sách, thẻ, câu hỏi. `node cases-model-test.cjs` mở từng ca trên mô hình với người giả lập; thêm số vùng, như 4,5, để chỉ chạy các vùng đó, và PICTURES=thư_mục để lưu ảnh.

## Phòng khám: giải thích bệnh cho bệnh nhân

Màn hình 13 vùng luôn hiện đầu tiên. Hai tab ở góc trên mở trang riêng: Học tập (mọi tình huống lâm sàng và Ca bí ẩn, `study.js`) và Phòng khám. Trong Phòng khám, bác sĩ gõ tên bệnh (có dấu, không dấu, tên tắt như ACL) hoặc chọn vùng cơ thể, rồi bấm Trái hay Phải ngay trên dòng của bệnh. Camera mở ở chỗ tổn thương, bệnh hiện trên đúng bên đó của bệnh nhân, thẻ chữ lớn giải thích theo bốn bước: Bệnh gì, Vì sao, Điều trị, Khám ngay khi. Nút Bình thường tắt màu đỏ để so sánh. Nút Chọn bệnh đổi sang bệnh khác, bắt đầu từ các bệnh cùng vùng.

- `clinic.js`: khung của phòng khám. Đầu tệp ghi cách thêm một phần mới. Khi `body.clinic` bật, trauma.css ẩn công cụ học tập, chạm vào hình không mở thẻ cơ và dòng giải thích cử động tắt.
- `finder.js`: ô tìm, nút vùng và danh sách, dùng chung cho Học tập và Phòng khám. `explain.js`: thẻ cho bệnh nhân. `patient.js`: lời giải thích của 79 bệnh, bệnh hay gặp, tên tắt. Cấu trúc tổn thương lấy từ `cases.js`.
- `setSide('l' | 'r' | '')` trong trauma.js cho biết đang nói về bên nào. Ở khuỷu, gối, cổ chân và bàn chân ứng dụng chỉ bám một bên, nên bên được chọn quyết định bám bên nào.
- Nếu bên được chọn không có trong hình, ứng dụng nhắc đưa bên đó vào camera và không đánh dấu bên còn lại.
- Máy chỉ nhớ các bệnh vừa mở, không lưu thông tin bệnh nhân.

Giới hạn: lời giải thích do AI soạn, **chưa được bác sĩ duyệt**, bác sĩ cần đọc trước khi dùng. Phần điều trị của cả 79 bệnh đã được AI so với tài liệu mở được ngày 2026-12-26, việc này không thay cho bác sĩ duyệt. Mô hình là giải phẫu chung, không phải hình bên trong người bệnh, không dùng để chẩn đoán.

Nguồn đã so (ngày 2026-12-26):

- Trang cho bệnh nhân của AAOS OrthoInfo: phần lớn gãy xương, trật khớp, dây chằng, gân, sụn chêm, ống khuỷu, ống Guyon, lối thoát ngực, rễ cổ, liệt Erb, đau rát đùi ngoài, xẹp đốt sống, chèn ép khoang.
- HSS (khuỷu tay quần vợt), NHS (huyết khối tĩnh mạch sâu, đau thần kinh tọa, ống cổ tay, gãy đầu trên xương cánh tay), AAFP (bong gân cổ chân, bong gân gấp sâu ngón tay), Merck Manual (nền đốt bàn năm, trật xương nguyệt), Cleveland Clinic (Monteggia, dáng đi Trendelenburg).
- Bài trên PMC và PubMed: thần kinh quay (PMC7736027), thân xương cánh tay (PMC7845564), gian cốt sau (PMC3715629), gian cốt trước (PMC9547755), giữa (PMC8560160), nách (PMC4459412), cơ bì (PMC6973755), ngực dài (PMC3613528), phụ (PMC11486136), trên vai (PMC7465639), đùi (PMC7213680), bịt (PMC10545616), mông trên (16936578), ngồi (10943188), chày (PMC6664834), mác (PMC2684217), ống cổ chân và mác sâu (PMC11971194), Galeazzi trẻ em (PMC2505249), thuyền nguyệt (PMC5644424), Bankart (s40001-023-01160-0), góc sau ngoài gối (19341932), trật gối (PMC535529), Maisonneuve (PMC8461909), Volkmann (PMC8582494). Liệt Klumpke: StatPearls. Chèn ép ở nách: Physiopedia.

Nguồn cho thần kinh cơ bì và thần kinh đùi là báo cáo một ca, nên yếu hơn. Chưa tìm được nguồn cho hai lời khuyên: chống gậy ở tay bên kia khi yếu cơ mông, và giữ lòng bàn chân khỏi trầy xước khi mất cảm giác. Phần Khám ngay khi chỉ được so ở những bệnh mà tài liệu có nêu dấu hiệu nguy hiểm, còn lại viết theo kiến thức giáo khoa phổ biến.

Kiểm tra: `node patient-test.mjs` (đủ bài, câu ngắn, không thuật ngữ), `node patient-ui-test.cjs` (tìm bệnh, bốn bước, bốn cỡ màn hình), `node patient-model-test.cjs` (vòng đỏ nằm đúng bên của người giả lập, cả hai camera; thêm số vùng để chạy từng phần).

## Rà soát nội dung y khoa

Ngày 2026-12-26, AI (Claude) đọc soát toàn bộ 122 thẻ cơ, 11 cặp cử động, 79 tình huống, tên cấu trúc và mốc xương. Đây không phải là sự phê duyệt của bác sĩ.

- Thẻ cơ chi trên, chi dưới, cổ và bụng được so với bảng của Texas Tech University HSC. Bảng cơ lưng không mở được lần này, nên cơ lưng chỉ được đọc soát.
- Tầm vận động khớp khớp với bảng AAOS trên Physiopedia. Tầm gấp ngón tay (100°) không có trong bảng đó.
- 83 mã sách NCBI Bookshelf được xác nhận đúng tên bài qua kết quả tìm kiếm, nội dung bài không mở được vì NCBI chặn máy chủ. 6 bài PMC đã mở được.
- Mốc xương được kiểm tra bằng vị trí trên lưới xương, trừ xương bả vai, xương đòn, đốt L3 và xương ức chỉ đọc tọa độ. Khe cùng và đỉnh xương cùng của nguồn đặt sai chỗ, pack_marks.mjs đặt lại.

## Chú thích chi tiết

Bật Chú thích chi tiết trong công cụ Hiển thị để xem tên các cấu trúc đang nhìn thấy, ở mọi vùng và mọi lớp đang bật: xương, mốc xương, cơ, gân, dây chằng, động mạch, tĩnh mạch, thần kinh. Mỗi bên có tối đa 15 tên (9 tên trên màn hình hẹp), các lớp chia đều chỗ, cấu trúc hai bên chỉ ghi tên một lần. Khi thấy hai bàn tay, tên chỉ gắn vào một bàn tay.

Vài lần mỗi giây, labels.js vẽ một ảnh ẩn cỡ nhỏ ghi số hiệu và độ sâu của cấu trúc ở từng điểm. Chỉ cấu trúc thật sự lộ ra trong ảnh này mới có tên. Đầu dây chỉ bám vào một điểm của lưới và được tính lại ở mỗi khung hình theo đúng các bước của shader, nên khi đổi torsoShift trong torso.js phải đổi cả bản GLSL và bản JavaScript.

- names.js: tên tiếng Việt theo tên gốc của Z-Anatomy. Tên phần lên và phần xuống của cơ thang trong dữ liệu gốc bị đổi chỗ cho nhau, nên ở đây ghi phần trên và phần dưới theo vị trí thật.
- landmarks.js: mốc xương lấy từ các đường chỉ của Z-Anatomy, là điểm theo mm trong hệ tọa độ atlas, chỉ có bên trái. Lệch với bề mặt xương tối đa khoảng 8 mm.

Tạo lại landmarks.js: giải nén Z-Anatomy.zip như phần Tạo lại dữ liệu 3D, để tệp blend ở /tmp/z.blend, cài bpy, rồi chạy:

    python3 extract_marks.py
    node pack_marks.mjs

Kiểm tra bằng CHROME=/đường/dẫn/chromium node labels-test.cjs khi đang phục vụ docs trên cổng 3100. Thêm số vùng (data-i), như 4,5, để chỉ chạy các vùng đó, và PICTURES=thư_mục để lưu ảnh. Tên cấu trúc chưa được bác sĩ giải phẫu duyệt.

## Chụp ảnh

Nút máy ảnh ở góc trên bên phải lưu hình camera cùng mô hình và chú thích, không kèm các nút. snapshot.js ghép ảnh ngay trong khung hình vừa vẽ, vì sau đó trình duyệt xóa vùng vẽ WebGL. frameUI trong trauma.js ghi lại phần mô hình bị che vào cover để ảnh lưu giống trên màn hình; khi đổi cách che bằng CSS thì phải đổi cả cover. Máy tính và Android tải ảnh JPEG về máy. iPhone và iPad mở bảng chia sẻ để chọn Lưu hình ảnh. Ảnh không được gửi đi đâu. Kiểm tra bằng node snapshot-test.cjs.

## Đồ họa chân thật

surface.js tạo bề mặt xương, cơ, gân, mạch máu và thần kinh bằng công thức, không dùng ảnh chụp hay mô hình bên ngoài. Vị trí gân và sụn khớp lấy từ dữ liệu nguồn, còn vân thớ cơ là ước tính từ hình dạng (xem phần Cơ, gân và sụn khớp). Ánh sáng dùng mô hình GGX, ánh sáng tán xạ trong mô mềm và bóng ở khe hẹp có màu.

post.js vẽ mô hình kèm độ sâu, tính bóng tiếp xúc ở nửa độ phân giải rồi phủ lên video cùng một lớp bóng mềm trên da. roomlight.js lấy màu, độ sáng và hướng sáng gần đúng từ ảnh camera 32 x 24 điểm, chỉ xử lý trên thiết bị.

quality.js chọn mức vẽ theo số khung hình đo được. Máy tính bắt đầu ở mức cao nhất, điện thoại bắt đầu ở mức nhẹ và chỉ thử mức cao một lần khi chạy mượt. Khi chậm, ứng dụng chuyển ngay về mức nhẹ (không có bóng tiếp xúc, lưới rút gọn) và ghi nhớ cho lần mở sau. Nếu AI nhận diện chậm, ứng dụng so sánh một lần với mức nhẹ và giữ mức nhẹ khi AI nhanh hơn rõ. Kiểm tra bằng node quality-test.mjs.

Kiểu xem Chân thật (trước đây là Khối đặc) là mặc định. Ở kiểu này lớp cơ che xương bên dưới như thật. Kéo độ trong suốt của lớp Cơ để nhìn xuyên qua.

Tham khảo
- Barré-Brisebois và Bouchard, Approximating Translucency, GDC 2011
- Mikkelsen, Bump Mapping Unparametrized Surfaces on the GPU
- Jimenez và cộng sự, Practical Realtime Strategies for Accurate Indirect Occlusion
- Bichlmeier và cộng sự, Contextual Anatomic Mimesis, ISMAR 2007

## Dáng xương nam và nữ

Bảng điều khiển có mục Dáng xương: Tự động, Nam, Nữ. Atlas gốc là cơ thể nam. Khi chọn Nữ, xương chậu, xương cùng và xương cụt chuyển sang hình dạng nữ.

- Hình dạng nữ lấy từ xương chậu của Visible Human Female (thư viện HuBMAP CCF, CC BY 4.0). `female/pelvis.py` uốn lưới nam theo xương nữ và ghi độ dịch chuyển của từng điểm vào `docs/female.bin` (lưới 6 mm). `shape.js` tải tệp này khi cần và dịch mọi lưới trong vùng, nên cơ, dây chằng, mạch máu và thần kinh vẫn dính vào xương. `placed` dịch một mốc giải phẫu riêng lẻ.
- Sai số bề mặt so với xương nữ gốc trung bình khoảng 1,2 mm. Góc dưới mu tăng từ khoảng 75 lên 83 độ. Trung bình đo bằng CT là 68,6 độ ở nam và 87,4 độ ở nữ (Anat Cell Biol 2020; 53: 27–35), nhưng cách đo không hoàn toàn giống nhau.
- Đây là xương của một người. Người hiến có khung chậu rộng hơn bình thường nên đã được thu hẹp để khoảng cách hai khớp háng hợp lý.
- **Chỉ là ước tính:** cơ, dây chằng, mạch máu, thần kinh và đầu trên xương đùi quanh chậu được kéo theo xương, không lấy từ dữ liệu nữ. Các vùng khác (vai, tay, gối, bàn chân, hộp sọ) dùng chung một mẫu và chỉ co giãn theo người trước camera. Cơ quan sinh dục không được vẽ.

Tự động đoán từ khuôn mặt bằng một mạng nhỏ (`docs/movenet/face.json`, 4,4 MB) chạy trong worker của MoveNet, ảnh không rời máy. `facebox.js` cắt khuôn mặt theo mắt và mũi, `sex.js` gộp ít nhất bốn hình rồi mới quyết định, một lần cho mỗi người. Khi chưa chắc, ứng dụng dùng mẫu nam. AI chỉ đọc vẻ ngoài của khuôn mặt và có thể sai, nên lựa chọn bằng tay luôn được ưu tiên và được nhớ trên máy.

Kết quả trên ảnh kiểm tra của FairFace, là ảnh AI chưa thấy khi học:

- Riêng mạng khuôn mặt, 5.250 ảnh: đúng 92,9% từng ảnh (nam 92,6%, nữ 93,3%). Thấp nhất là người da đen (89%) và Đông Nam Á (90,8%). Khi mạng chắc trên 80%, tức 86% số ảnh, đúng 97,2%.
- Cả chuỗi MoveNet, cắt khuôn mặt và mạng, 840 ảnh: MoveNet thấy đủ mắt mũi ở 232 ảnh, trong đó đúng 97,4%. Nhiều ảnh FairFace chụp quá sát nên MoveNet bỏ qua.
- Chưa đo trên camera thật.

Mạng là MobileNetV2 (trọng số ImageNet của Keras, Apache 2.0) được huấn luyện thêm bằng `face/train.py` trên FairFace (Kärkkäinen và Joo, CC BY 4.0).

Kiểm tra bằng `node sex-test.mjs`. Tăng số phiên bản trong shape.js khi đổi female.bin và trong skeleton.js khi đổi movenet.js hoặc mạng khuôn mặt.

## Hai bộ nhận diện cơ thể

MediaPipe Pose tìm khuôn mặt trước rồi mới suy ra phần còn lại, nên thường đặt sai khớp khi chỉ thấy chân, khi quay lưng hoặc khi đứng sát camera. Vì vậy ứng dụng chạy thêm MoveNet trong một worker riêng (movenet.js, build ra docs/movenet/worker.js).

- MoveNet quyết định vị trí vai, khuỷu, cổ tay, hông, gối và cổ chân trên ảnh. Nó không cho độ sâu, bàn tay, bàn chân.
- MediaPipe bổ sung độ sâu, hướng bàn tay, bàn chân và đường viền người, nhưng chỉ khi các khớp của nó trùng với MoveNet. Khi không trùng, skeleton.js nhớ bên nào ở phía trước, và bàn chân giữ hướng cũ rồi về hướng mặc định.
- Khớp nằm sát mép ảnh được coi là không thấy, vì MoveNet dồn các khớp ngoài khung vào mép.
- Worker bắt đầu với bản Lightning, thử card đồ họa, rồi chuyển sang bản Thunder nếu mỗi lần chạy không quá 60 ms. Nếu worker lỗi, ứng dụng dùng riêng MediaPipe như trước.
- Ở vùng khuỷu, gối, cổ chân và bàn chân, cả hai bên được hiển thị cùng lúc khi MoveNet hoạt động. Đặt mốc thủ công vẫn dùng được.

Trọng số MoveNet (Google, Apache 2.0) lấy từ gói npm @vladmandic/human-models 3.0.4. TensorFlow.js 4 (Google, Apache 2.0). Giấy phép: docs/Apache.txt.

### Bám theo AI 3D (tuỳ chọn)

Công tắc "Bám theo AI 3D" trong công cụ Cơ thể đổi nguồn khớp xương sang InstantHMR (`body3d/`). Mặc định tắt, nhớ theo máy. Cần WebGPU với số 16 bit và tải khoảng 85 MB từ Hugging Face ở lần đầu; ảnh camera không rời máy. Máy không đủ điều kiện, báo lỗi hoặc cần hơn 120 ms mỗi hình tự trở về cách bám thường.

- `body3d/source.js` tải và gọi AI, `body3d/landmarks.js` đổi 70 điểm sang 33 mốc của ứng dụng và đối chiếu với MoveNet: khuỷu, cổ tay lệch được đưa về chỗ MoveNet thấy hoặc ẩn đi; phần lớn khớp lệch thì bỏ hình đó.
- Hình không phải chờ hai bộ nhận diện kia: MoveNet đối chiếu mỗi 160 ms (liên tục khi có khớp phải sửa), MediaPipe lấy đường viền người mỗi 500 ms. AI bắt đầu hình mới ngay khi rảnh.
- Lúc tải AI và ba giây đầu mỗi vùng không tính vào việc chọn mức đồ họa.
- `docs/thu-ai-3d/joints.onnx` tính 70 điểm từ tư thế, xuất từ khung MHR và bảng điểm của InstantHMR (SAM License, kèm trong `LICENSE-SAM.txt`). Trọng số InstantHMR chỉ dùng phi thương mại.
- AI và phần vẽ dùng chung card đồ họa. Khi AI mất quá 85 ms mỗi hình, `body3d/share.js` bớt đồ họa từng bước (bóng đổ, rồi đồ họa nhẹ) và trả lại nếu không giúp được. Người dùng có thể chọn "Ưu tiên đồ họa". AI chỉ tự dừng khi quá 400 ms, và có thông báo.
- Kiểm tra: `node share-test.mjs` và `node body-ai-test.mjs`. `window.smartXrayBodyDevice='cpu'` chạy bản nhỏ trên CPU để thử không cần card đồ họa.

### Cơ, gân và sụn khớp

- extract_full.py lấy cơ, xương và dây chằng của bên trái từ Z-Anatomy. Hai bên của atlas là ảnh gương chính xác nên bên phải được lật lúc tải (mirror trong full.js). Nhờ vậy số cơ tăng gần gấp đôi mà dung lượng tải không tăng.
- Dữ liệu nguồn đánh dấu từng mặt là gân, sụn hay thịt cơ. pack_full.py ghi dấu này cho từng đỉnh, vì vậy gân nằm đúng chỗ thay vì được ước lượng. Riêng cân chung của cơ dựng sống ở vùng thắt lưng cùng không có dấu trong nguồn nên được thêm gần đúng theo mô tả giải phẫu.
- grain trong surface.js duỗi thẳng từng cơ theo đường giữa và bề rộng của nó, để thớ cơ uốn và tỏa quạt theo hình cơ. Bảng course ghi hướng thớ cho các cơ dẹt mà trục dài không trùng hướng thớ. Vân thớ là hình vẽ thủ tục, không phải dữ liệu đo.
- Bảng điều khiển có lớp Dây chằng và lớp Gân riêng. Gân là một phần của lưới cơ, được tách theo dấu trong dữ liệu nguồn ngay khi vẽ (uniform parts). Khi chỉ bật Gân, ứng dụng chỉ vẽ các tam giác có gân. Bật Cơ sẽ bật kèm Gân, sau đó có thể tắt riêng.
- Dây chằng bánh chè nằm trong lớp Gân vì nguồn coi nó là gân cơ tứ đầu. Bao khớp, mạc giữ gân (trừ mạc giữ gân gấp cổ tay) và cân gan tay, gan chân không được đưa vào vì che khuất cấu trúc bên trong. Màu vàng của dây chằng là để dễ phân biệt.
- Các dây chằng rộng và mỏng nằm sát xương (dây chằng dọc trước, dọc sau, cùng chậu, dây chằng vàng, gian gai, các màng) được vẽ như một lớp sợi trong mờ có viền rõ khi lớp Xương đang bật, để vẫn đọc được đốt sống và xương cùng. Hình dạng không đổi so với nguồn. Khi tắt lớp Xương, chúng được vẽ đặc. Danh sách nằm ở isSheet trong surface.js.
- Mỗi vùng trong bảng views có thể có giới hạn hiển thị. Xương và gân lân cận mờ dần ở giới hạn đó thay vì cụt giữa chừng.

## Cơ thể hoạt động theo cử động

Góc khớp được đo từ camera. Mọi thứ còn lại trong mục này là mô hình tính từ góc khớp và số liệu đã công bố, vì camera không đo được lực cơ, dòng máu hay tín hiệu thần kinh. Bảng điều khiển (tab Cơ thể) ghi riêng hai phần, có công tắc tắt toàn bộ, tắt tô sáng cơ, tắt dòng máu và tín hiệu.

- **Khớp** (`kinematics.js`): tâm khớp và trục bản lề đo trên xương của atlas (khớp vòng tròn vào hai lồi cầu đùi, sai số dưới 0,6 mm). Khuỷu và gối chỉ gập trong một mặt phẳng, nên khi gập chúng cho biết xương cánh tay, xương đùi đang xoay bao nhiêu. Xương quay xoay quanh xương trụ khi sấp ngửa. Xương bánh chè trượt trên rãnh đùi. Bả vai xoay lên khoảng 1° cho mỗi 2° của tay (Ludewig 2009). Các cơ bám vào bả vai đi theo đúng xương, cơ tròn lớn căng thẳng từ góc dưới bả vai tới xương cánh tay.
- **Cơ và gân** (`living.js`): độ ngắn lại = cánh tay đòn × góc khớp, cánh tay đòn làm tròn từ Murray 2000 (khuỷu) và Arnold 2010 (chân), còn lại là giá trị gần đúng. Bụng cơ giữ nguyên thể tích nên ngắn lại thì phồng ra, đầu gân trượt theo. Mức gắng sức suy từ trọng lực và tốc độ cử động cho người 70 kg; màu sáng được phóng đại (căn bậc hai) để thấy được. Không biết người dùng có cầm vật nặng hay gồng cơ.
- **Dây chằng**: mỗi đầu bám vào đúng xương của nó. Sáng hơn khi hai đầu xa nhau hơn tư thế nghỉ, xỉn khi chùng. Đây là khoảng cách thẳng giữa hai đầu, không tính phần vòng qua xương.
- **Mạch máu**: khoảng cách tới tim đi dọc theo mạng mạch, tính sẵn cho từng đỉnh. Sóng mạch chạy khoảng 6 m/s ở động mạch chủ và 9 m/s ở chi; máu trong động mạch chảy ra, trong tĩnh mạch chảy về. Các tốc độ này là giá trị tròn do chúng tôi chọn theo cỡ sinh lý bình thường. Độ nở thành mạch và độ tương phản của dòng máu được phóng đại. Nhịp tim (68 đến 160) là ước tính từ mức cử động, không phải số đo.
- **Dây thần kinh**: tín hiệu đi ra cơ và đi về tủy sống, vẽ chậm hơn thật khoảng 100 lần.
- `node living-data.mjs` tạo lại `docs/living.bin` (1 MB) sau khi full.bin hoặc full-net.bin thay đổi. `node living-test.mjs` kiểm tra khớp, chiều co của từng cơ, tải trọng khi ngồi xổm và đứng thẳng, nhịp mạch và hai bên trái phải.
- Bước biến dạng nằm ở hai nơi phải sửa cùng nhau: SKIN và skinned trong full.js, torsoShift và shift trong torso.js.
- Chưa mô phỏng: cơ thân mình và cơ mặt co, hô hấp, tim đập. Vùng Bàn tay, Cổ tay chỉ có dòng máu và tín hiệu thần kinh.

Nguồn: Murray, Buchanan, Delp 2000 (J Biomech 33:943); Arnold và cs. 2010 (Ann Biomed Eng, PMC2903973); Ludewig và cs. 2009 (JBJS, PMC2657311); DeFrate và cs. 2007 (AJSM, PMC1945121); tỷ lệ khối lượng các đoạn chi theo Winter.
