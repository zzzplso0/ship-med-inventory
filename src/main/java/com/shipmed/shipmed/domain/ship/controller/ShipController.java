package com.shipmed.shipmed.domain.ship.controller;

import com.shipmed.shipmed.domain.ship.dto.request.ShipCreateRequest;
import com.shipmed.shipmed.domain.ship.dto.response.ShipDto;
import com.shipmed.shipmed.domain.ship.service.ShipService;
import com.shipmed.shipmed.global.request.CursorCodec;
import com.shipmed.shipmed.global.request.CursorQuery;
import com.shipmed.shipmed.global.request.IdCursor;
import com.shipmed.shipmed.global.response.CursorResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;


@RequiredArgsConstructor
@RequestMapping("/api/ships")
@RestController
public class ShipController {

    private final ShipService shipService;

    @PostMapping
    public ResponseEntity<ShipDto> createShip(@Valid @RequestBody ShipCreateRequest shipCreateRequest) {
        ShipDto shipDto = shipService.create(shipCreateRequest);

        return ResponseEntity.status(HttpStatus.CREATED).body(shipDto);
    }

    @GetMapping
    public ResponseEntity<CursorResponse<ShipDto>> getAllShips(@Valid @ModelAttribute CursorQuery cursorQuery) {
        IdCursor decode = CursorCodec.decode(cursorQuery.cursor(), IdCursor.class);

        return ResponseEntity.ok(shipService.getAllShips(decode, cursorQuery.size()));
    }
}
