package com.shipmed.shipmed.domain.stock.dto.request;

import java.time.Instant;
import java.time.LocalDate;

public record LotCursor(
        LocalDate expiryDate,
        Instant receivedAt,
        Long id
) {
    public LotCursor {
        if (expiryDate == null || receivedAt == null || id == null) {
            throw new IllegalArgumentException("expiryDate, receivedAt 또는 id는 Null일 수 없습니다.");
        }
    }
}
