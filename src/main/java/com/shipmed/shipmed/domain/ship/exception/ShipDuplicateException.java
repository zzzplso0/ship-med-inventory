package com.shipmed.shipmed.domain.ship.exception;

import com.shipmed.shipmed.global.exception.ErrorCode;

public class ShipDuplicateException extends ShipException {

    public ShipDuplicateException() {
        super(ErrorCode.DUPLICATE_SHIP_NAME);
    }
}
