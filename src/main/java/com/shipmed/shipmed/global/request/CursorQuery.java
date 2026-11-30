package com.shipmed.shipmed.global.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record CursorQuery(
        String cursor,
        @Min(1) @Max(100) Integer size
) {

    public static final int CURSOR_DEFAULT_SIZE = 20;

    public CursorQuery {
        cursor = (cursor == null || cursor.isBlank()) ? null : cursor;
        size = (size == null) ? CURSOR_DEFAULT_SIZE : size;
    }
}
