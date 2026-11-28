import base64
import os
import json
import time
import uuid
import threading
import cv2
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from ultralytics import YOLO
from rules import StopMonitor

source = os.environ["CAMERA_RTSP"]
origin = os.environ["DASHBOARD_ORIGIN"].rstrip("/")
from pathlib import Path
rule_file = Path(__file__).with_name("camera-rule.json")
config = json.loads(rule_file.read_text(encoding="utf-8")) if rule_file.exists() else {}
zone = np.float32(config["zone"] if "zone" in config else json.loads(os.environ["ZONE"]))
if zone.ndim != 2 or zone.shape[1] != 2 or len(zone) < 3 or not np.all((zone >= 0) & (zone <= 1)):
    raise ValueError("ZONE must contain normalized polygon corners")
threshold = float(config.get("seconds", os.getenv("STOP_SECONDS", "3")))
latest = None
app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=[origin], allow_methods=["GET"])


def publish_frames():
    global latest
    model = YOLO("yolov8n.pt")
    event = None
    while True:
        capture = cv2.VideoCapture(source, cv2.CAP_FFMPEG, [cv2.CAP_PROP_OPEN_TIMEOUT_MSEC, 5000, cv2.CAP_PROP_READ_TIMEOUT_MSEC, 5000])
        rules = StopMonitor(threshold)
        try:
            while True:
                ok, frame = capture.read()
                if not ok:
                    break
                h,w = frame.shape[:2]
                polygon = (zone * [w-1,h-1]).astype(np.int32)
                now = time.monotonic()
                result = model.track(frame, persist=True, classes=[2,3,5,7], tracker="bytetrack.yaml", verbose=False)[0]
                cv2.polylines(frame,[polygon],True,(0,200,255),2)
                trigger = None
                for box in result.boxes:
                    if box.id is None:
                        continue
                    vehicle = int(box.id.item())
                    x,y,r,b = map(int,box.xyxy[0].tolist())
                    point = ((x+r)//2,b)
                    inside = cv2.pointPolygonTest(polygon,point,False)>=0
                    elapsed, fired = rules.update(vehicle,point,inside,now,max(3,(r-x)*.055))
                    color = (50,60,250) if elapsed>=threshold else (0,210,255) if inside else (110,230,170)
                    cv2.rectangle(frame,(x,y),(r,b),color,2)
                    cv2.putText(frame,f"#{vehicle}  {elapsed:.1f}s",(x,max(20,y-5)),0,.6,color,2)
                    if fired:
                        trigger = vehicle
                image = "data:image/jpeg;base64,"+base64.b64encode(cv2.imencode(".jpg",frame,[cv2.IMWRITE_JPEG_QUALITY,72])[1]).decode()
                if trigger is not None:
                    event = dict(id=uuid.uuid4().hex,image=image,label=f"ID {trigger} · {time.strftime('%H:%M:%S')} · {threshold:g} с")
                latest = (time.monotonic(),dict(image=image,event=event))
        finally:
            capture.release()
            latest = None
        time.sleep(2)


@app.on_event("startup")
def launch():
    threading.Thread(target=publish_frames,daemon=True).start()


@app.get("/frame")
def frame():
    snapshot = latest
    if snapshot is None or time.monotonic()-snapshot[0]>5:
        raise HTTPException(503,"No current frame")
    return snapshot[1]
