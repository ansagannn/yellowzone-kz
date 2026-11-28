from pathlib import Path
from datetime import datetime
import csv
import tkinter as tk
from tkinter import filedialog, messagebox, simpledialog
import cv2
import numpy as np
from ultralytics import YOLO
from rules import StopMonitor


def run(root):
    source = filedialog.askopenfilename(title="Выбери запись камеры", filetypes=[("Видео", "*.mp4 *.mov *.avi *.mkv"), ("Все файлы", "*.*")])
    if not source:
        return
    threshold = simpledialog.askfloat("Порог демо", "Сколько секунд машина должна стоять в зоне?", initialvalue=3, minvalue=0.5, maxvalue=3600, parent=root)
    if threshold is None:
        return
    cap = cv2.VideoCapture(source)
    try:
        fps = cap.get(cv2.CAP_PROP_FPS)
        ok, raw = cap.read()
        if not ok or not 0 < fps < 1000:
            raise ValueError("Не удалось прочитать видео или частоту кадров. Попробуй MP4 H.264.")
        h, w = raw.shape[:2]
        scale = min(1, 1100 / w, 650 / h)
        size = (round(w * scale), round(h * scale))
        first = cv2.resize(raw, size)
        zone = []
        win = "Zone | click corners | Enter: accept | R: reset | Esc: exit"
        cv2.namedWindow(win)
        def click(event, x, y, flags, userdata):
            if event == cv2.EVENT_LBUTTONDOWN:
                zone.append((x, y))
        cv2.setMouseCallback(win, click)
        while True:
            view = first.copy()
            if zone:
                cv2.polylines(view, [np.int32(zone)], len(zone) >= 3, (0, 220, 255), 2)
                for p in zone:
                    cv2.circle(view, p, 4, (0, 220, 255), -1)
            cv2.imshow(win, view)
            key = cv2.waitKey(30) & 255
            if key == 27 or cv2.getWindowProperty(win, cv2.WND_PROP_VISIBLE) < 1:
                return
            if key in (10, 13) and len(zone) >= 3 and cv2.contourArea(np.int32(zone)) > 50:
                break
            if key in (82, 114):
                zone.clear()
        cv2.destroyWindow(win)
        model = YOLO("yolov8n.pt")
        monitor = StopMonitor(threshold)
        output = Path("sessions") / datetime.now().strftime("%Y%m%d-%H%M%S-%f")
        output.mkdir(parents=True)
        polygon = np.int32(zone)
        frame_index = 0
        events = []
        screen = "AI Camera Safety | Yellow Zone | Esc: finish"
        while ok:
            frame = cv2.resize(raw, size)
            t = frame_index / fps
            result = model.track(frame, persist=True, tracker="bytetrack.yaml", classes=[2, 3, 5, 7], verbose=False)[0]
            cv2.polylines(frame, [polygon], True, (0, 220, 255), 2)
            pending = []
            for box in result.boxes:
                if box.id is None:
                    continue
                vehicle = int(box.id.item())
                x, y, right, bottom = map(int, box.xyxy[0].tolist())
                point = ((x + right) // 2, bottom)
                inside = cv2.pointPolygonTest(polygon, point, False) >= 0
                elapsed, alert = monitor.update(vehicle, point, inside, t, max(3, (right-x)*0.055))
                color = (50, 75, 245) if elapsed >= threshold else (0, 205, 245) if inside else (100, 220, 130)
                cv2.rectangle(frame, (x, y), (right, bottom), color, 2)
                cv2.circle(frame, point, 4, color, -1)
                cv2.putText(frame, f"ID {vehicle}  {elapsed:.1f}s", (x, max(20, y-6)), 0, .55, color, 2)
                if alert:
                    pending.append((vehicle, elapsed))
            for vehicle, elapsed in pending:
                name = f"event-{frame_index}-{vehicle}.jpg"
                (output/name).write_bytes(cv2.imencode(".jpg", frame)[1].tobytes())
                events.append([Path(source).name, vehicle, round(t, 2), round(elapsed, 2), name, "На проверке"])
            cv2.putText(frame, f"CAM 01   {t:.1f}s   Events: {len(events)}", (12, 25), 0, .65, (255,255,255), 2)
            cv2.imshow(screen, frame)
            if cv2.waitKey(max(1, round(1000/fps))) & 255 == 27 or cv2.getWindowProperty(screen, cv2.WND_PROP_VISIBLE) < 1:
                break
            frame_index += 1
            ok, raw = cap.read()
        def save():
            with (output/"events.csv").open("w", newline="", encoding="utf-8-sig") as f:
                writer = csv.writer(f)
                writer.writerow(["Видео", "ID", "Время видео, с", "Остановка, с", "Кадр", "Решение"])
                writer.writerows(events)
        save()
        cv2.destroyAllWindows()
        for entry in events:
            photo = cv2.imdecode(np.frombuffer((output/entry[4]).read_bytes(), np.uint8), 1)
            cv2.imshow("Event review", photo)
            cv2.waitKey(100)
            answer = messagebox.askyesnocancel("Проверка", f"Автомобиль {entry[1]}, время {entry[2]} с. Подтвердить событие?\nДа — подтвердить, Нет — отклонить, Отмена — завершить проверку.")
            if answer is None:
                break
            entry[-1] = "Подтверждено" if answer else "Отклонено"
            save()
        messagebox.showinfo("Анализ завершён", f"Событий: {len(events)}\nРезультаты: {output.resolve()}")
    finally:
        cap.release()
        cv2.destroyAllWindows()


if __name__ == "__main__":
    root = tk.Tk()
    root.withdraw()
    try:
        run(root)
    except Exception as exc:
        messagebox.showerror("Ошибка анализа", str(exc))
    finally:
        root.destroy()
