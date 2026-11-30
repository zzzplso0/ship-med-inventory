package com.shipmed.shipmed.domain.ship.service;

import com.shipmed.shipmed.domain.ship.dto.request.ShipCreateRequest;
import com.shipmed.shipmed.domain.ship.dto.response.ShipDto;
import com.shipmed.shipmed.global.request.IdCursor;
import com.shipmed.shipmed.global.response.CursorResponse;

public interface ShipService {

    ShipDto create(ShipCreateRequest shipCreateRequest);
    CursorResponse<ShipDto> getAllShips(IdCursor after, int size);
}
