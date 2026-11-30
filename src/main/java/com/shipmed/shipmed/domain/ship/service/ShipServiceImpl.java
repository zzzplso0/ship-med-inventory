package com.shipmed.shipmed.domain.ship.service;

import com.shipmed.shipmed.domain.ship.dto.ShipMapper;
import com.shipmed.shipmed.domain.ship.dto.request.ShipCreateRequest;
import com.shipmed.shipmed.domain.ship.dto.response.ShipDto;
import com.shipmed.shipmed.domain.ship.entity.Ship;
import com.shipmed.shipmed.domain.ship.repository.ShipRepository;
import com.shipmed.shipmed.global.request.IdCursor;
import com.shipmed.shipmed.global.response.CursorResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Transactional(readOnly = true)
@RequiredArgsConstructor
@Service
public class ShipServiceImpl implements ShipService {

    private final ShipRepository shipRepository;
    private final ShipMapper shipMapper;

    @Transactional
    @Override
    public ShipDto create(ShipCreateRequest shipCreateRequest) {
        Ship ship = new Ship(shipCreateRequest.name());

        Ship savedShip = shipRepository.save(ship);

        return shipMapper.toDto(savedShip);
    }

    @Override
    public CursorResponse<ShipDto> getAllShips(IdCursor after, int size) {
        Long standard = (after == null) ? 0L : after.id();

        List<Ship> ships = shipRepository.findByIdGreaterThanOrderByIdAsc(standard, Limit.of(size+1));

        return CursorResponse.of(ships, size, ship -> new IdCursor(
                ship.getId())).map(shipMapper::toDto);
    }
}
