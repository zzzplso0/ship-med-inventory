package com.shipmed.shipmed.global.request;

public record IdCursor(
        Long id
) {
    public IdCursor {
        if (id == null) {
            throw new IllegalArgumentException("id는 Null일 수 없습니다.");
        }
    }
}
