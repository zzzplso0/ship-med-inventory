package com.shipmed.shipmed.domain.stock.service;

import com.shipmed.shipmed.domain.stock.dto.request.StockLotCreateRequest;
import com.shipmed.shipmed.domain.stock.dto.request.StockLotDisposalRequest;
import com.shipmed.shipmed.domain.stock.dto.request.LotCursor;
import com.shipmed.shipmed.domain.stock.dto.request.StockLotListQuery;
import com.shipmed.shipmed.domain.stock.dto.response.StockLotDisposalDto;
import com.shipmed.shipmed.domain.stock.dto.response.StockLotDto;
import com.shipmed.shipmed.domain.stock.dto.response.StockLotListDto;
import com.shipmed.shipmed.global.response.CursorResponse;

public interface StockLotService {

    StockLotDto create(Long shipId, StockLotCreateRequest stockLotCreateRequest, Long userId);

    CursorResponse<StockLotListDto> getLots(Long shipId, StockLotListQuery stockLotListQuery, LotCursor after, int size);

    StockLotDisposalDto discard(Long shipId, Long lotId, StockLotDisposalRequest stockLotDisposalRequest, Long userId);
}
