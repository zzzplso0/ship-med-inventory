package com.shipmed.shipmed.domain.usage.repository;

import com.shipmed.shipmed.domain.usage.dto.request.UsageCursor;
import com.shipmed.shipmed.domain.usage.dto.request.UsageHistoryQuery;
import com.shipmed.shipmed.domain.usage.dto.response.UsageHistoryAllocationRow;
import com.shipmed.shipmed.domain.usage.dto.response.UsageHistoryRow;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.Instant;
import java.util.List;

@Mapper
public interface UsageHistoryQueryMapper {

    List<UsageHistoryRow> selectUsages(@Param("shipId") Long shipId, @Param("query") UsageHistoryQuery query,
                                       @Param("fromAt") Instant fromAt, @Param("toBefore")Instant toBefore,
                                       @Param("after") UsageCursor after, @Param("limit") int limit);

    List<UsageHistoryAllocationRow> selectAllocations(@Param("usageIds") List<Long> usageIds);
}
