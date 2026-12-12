package com.voltconnect.realtime;

/** Message pushed to browsers over /ws/events. */
public record RealtimeEvent(String type, Object data) {}
