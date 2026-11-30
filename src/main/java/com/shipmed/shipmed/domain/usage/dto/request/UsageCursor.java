package com.shipmed.shipmed.domain.usage.dto.request;

import java.time.Instant;

public record UsageCursor(
        Instant usedAt,
        Long id
) {
    public UsageCursor {
        if (usedAt == null || id == null) {
            throw new IllegalArgumentException("usedAt 또는 id는 Null일 수 없습니다.");
        }
    }
}
