from math import dist


class StopMonitor:
    def __init__(self, threshold):
        self.threshold = threshold
        self.tracks = {}

    def update(self, vehicle, point, inside, time, tolerance):
        state = self.tracks.get(vehicle)
        if not inside:
            self.tracks.pop(vehicle, None)
            return 0, False
        if state is None or time - state["last"] > 0.65 or dist(point, state["anchor"]) > tolerance:
            state = dict(anchor=point, start=time, issued=False)
            self.tracks[vehicle] = state
        state["last"] = time
        elapsed = time - state["start"]
        alert = elapsed >= self.threshold and not state["issued"]
        if alert:
            state["issued"] = True
        return elapsed, alert
