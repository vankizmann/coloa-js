# Exports YOLO26n to ONNX for onnxruntime-node. Runs once, inside Docker, because
# the export needs PyTorch and nothing at runtime does:
#
#   docker run --rm -v "$PWD/weights:/weights" python:3.12-slim sh -c \
#       "pip install -q --extra-index-url https://download.pytorch.org/whl/cpu ultralytics onnx onnxslim && python /weights/../scripts/export-weights.py"
#
# 480 px input: small objects stay detectable at about half the 640 px cost.
# The output is [1, 84, 4725]: per candidate box cx, cy, w, h and 80 class
# scores, in 480 px input coordinates. src/services/yolo.ts filters and runs NMS.

from ultralytics import YOLO

model = YOLO('/weights/yolo26n.pt')

model.export(format='onnx', imgsz=480, dynamic=False, simplify=True, opset=17)
