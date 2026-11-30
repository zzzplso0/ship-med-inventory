package com.shipmed.shipmed.domain.ship.service;

import com.shipmed.shipmed.domain.ship.dto.ShipMapperImpl;
import com.shipmed.shipmed.domain.ship.dto.request.ShipCreateRequest;
import com.shipmed.shipmed.domain.ship.dto.response.ShipDto;
import com.shipmed.shipmed.domain.ship.entity.Ship;
import com.shipmed.shipmed.domain.ship.repository.ShipRepository;
import com.shipmed.shipmed.global.request.CursorCodec;
import com.shipmed.shipmed.global.request.IdCursor;
import com.shipmed.shipmed.global.response.CursorResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Limit;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class ShipServiceTest {

	@Mock
	private ShipRepository shipRepository;

	private ShipService shipService;

	@BeforeEach
	void setUp() {
		shipService = new ShipServiceImpl(shipRepository, new ShipMapperImpl());
	}

	@Nested
	@DisplayName("선박 등록")
	class Create {
		@Test
		@DisplayName("요청한 이름으로 저장하고 저장된 id와 name을 반환한다")
		void givenValidRequest_whenCreate_thenSavesNameAndReturnsIdAndName() {
			given(shipRepository.save(any(Ship.class))).willReturn(ship(1L, "선박A"));

			ShipDto result = shipService.create(new ShipCreateRequest("선박A"));

			ArgumentCaptor<Ship> captor = ArgumentCaptor.forClass(Ship.class);
			verify(shipRepository).save(captor.capture());
			assertThat(captor.getValue().getName()).isEqualTo("선박A");
			assertThat(result).isEqualTo(new ShipDto(1L, "선박A"));
		}
	}

	@Nested
	@DisplayName("선박 목록")
	class GetAllShips {
		@Test
		@DisplayName("커서가 없으면 처음부터 size + 1개를 조회하고, 넘치면 size개와 마지막 행의 커서를 응답한다")
		void givenNoCursorAndMoreRows_whenGetAllShips_thenReturnsSizeRowsAndNextCursor() {
			given(shipRepository.findByIdGreaterThanOrderByIdAsc(0L, Limit.of(3)))
					.willReturn(List.of(ship(1L, "선박1"), ship(2L, "선박2"), ship(3L, "선박3")));

			CursorResponse<ShipDto> result = shipService.getAllShips(null, 2);

			assertThat(result.content()).containsExactly(new ShipDto(1L, "선박1"), new ShipDto(2L, "선박2"));
			assertThat(result.hasNext()).isTrue();
			assertThat(CursorCodec.decode(result.nextCursor(), IdCursor.class)).isEqualTo(new IdCursor(2L));
		}

		@Test
		@DisplayName("커서 다음부터 조회하고, 넘치지 않으면 nextCursor는 null")
		void givenCursorAndRemainingRows_whenGetAllShips_thenReturnsRowsAndNoNext() {
			given(shipRepository.findByIdGreaterThanOrderByIdAsc(2L, Limit.of(3)))
					.willReturn(List.of(ship(3L, "선박3")));

			CursorResponse<ShipDto> result = shipService.getAllShips(new IdCursor(2L), 2);

			assertThat(result.content()).containsExactly(new ShipDto(3L, "선박3"));
			assertThat(result.hasNext()).isFalse();
			assertThat(result.nextCursor()).isNull();
		}
	}

	private Ship ship(Long id, String name) {
		Ship ship = new Ship(name);
		ReflectionTestUtils.setField(ship, "id", id);
		return ship;
	}
}
