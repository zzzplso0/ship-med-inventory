package com.shipmed.shipmed.global.exception;

import java.util.Map;

public class InvalidCursorException extends BusinessException {

    public InvalidCursorException() {
        super(ErrorCode.INVALID_INPUT, Map.of("fieldErrors", Map.of("cursor", "커서 형식이 올바르지 않습니다.")));
    }
}
