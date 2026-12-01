package com.shipmed.shipmed.domain.ship;

import com.jayway.jsonpath.JsonPath;
import com.shipmed.shipmed.TestcontainersConfiguration;
import com.shipmed.shipmed.domain.ship.entity.Ship;
import com.shipmed.shipmed.domain.ship.repository.ShipRepository;
import com.shipmed.shipmed.domain.user.entity.Role;
import com.shipmed.shipmed.domain.user.entity.User;
import com.shipmed.shipmed.global.security.principal.CustomUserDetails;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import java.util.List;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
@Transactional
@SpringBootTest
class ShipIntegrationTest {

	@Autowired
	private WebApplicationContext context;

	@Autowired
	private ShipRepository shipRepository;

	private MockMvc mockMvc;
	private CustomUserDetails admin;

	@BeforeEach
	void setUp() {
		mockMvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();

		admin = principal(10L, Role.ADMIN, null);
	}

	// 등록
	@Test
	@DisplayName("관리자가 선박을 등록하면 201과 id, name을 응답하고 저장한다")
	void givenAdminAndValidName_whenCreate_thenReturns201AndSavesShip() throws Exception {
		String response = mockMvc.perform(createRequest("{\"name\":\"선박A\"}").with(user(admin)))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.name").value("선박A"))
				.andReturn().getResponse().getContentAsString();

		Number id = JsonPath.read(response, "$.id");
		Ship saved = shipRepository.findById(id.longValue()).orElseThrow();
		assertThat(saved.getName()).isEqualTo("선박A");
	}

	@Test
	@DisplayName("앞뒤 공백을 지운 이름으로 저장한다")
	void givenNameWithSpaces_whenCreate_thenReturns201AndSavesStrippedName() throws Exception {
		mockMvc.perform(createRequest("{\"name\":\" SHIP-002 \"}").with(user(admin)))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.name").value("SHIP-002"));
	}

	@Test
	@DisplayName("앞뒤 공백·대소문자만 다른 이름이 있으면 409이고 저장되지 않는다")
	void givenExistingNameIgnoringCaseAndSpaces_whenCreate_thenReturns409AndDoesNotSave() throws Exception {
		shipRepository.saveAndFlush(new Ship("SHIP-001"));
		long before = shipRepository.count();

		mockMvc.perform(createRequest("{\"name\":\" ship-001 \"}").with(user(admin)))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value("DUPLICATE_SHIP_NAME"));

		assertThat(shipRepository.count()).isEqualTo(before);
	}

	@Test
	@DisplayName("이름이 공백이면 400이고 저장되지 않는다")
	void givenBlankName_whenCreate_thenReturns400AndDoesNotSave() throws Exception {
		long before = shipRepository.count();

		mockMvc.perform(createRequest("{\"name\":\"   \"}").with(user(admin)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.name").exists());

		assertThat(shipRepository.count()).isEqualTo(before);
	}

	@Test
	@DisplayName("이름이 51자면 400이고 저장되지 않는다")
	void givenNameOf51Chars_whenCreate_thenReturns400AndDoesNotSave() throws Exception {
		long before = shipRepository.count();

		mockMvc.perform(createRequest("{\"name\":\"" + "가".repeat(51) + "\"}").with(user(admin)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.name").exists());

		assertThat(shipRepository.count()).isEqualTo(before);
	}

	// 목록
	@Test
	@DisplayName("파라미터가 없으면 처음 20개를 id 오름차순으로 응답하고 다음 커서를 준다")
	void givenNoParameters_whenGetShips_thenReturnsFirst20SortedByIdAndNextCursor() throws Exception {
		List<Ship> ships = saveShips();

		mockMvc.perform(get("/api/ships").with(user(admin)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content.length()").value(20))
				.andExpect(jsonPath("$.content[0].id").value(ships.get(0).getId()))
				.andExpect(jsonPath("$.content[0].name").value("선박1"))
				.andExpect(jsonPath("$.content[19].id").value(ships.get(19).getId()))
				.andExpect(jsonPath("$.hasNext").value(true))
				.andExpect(jsonPath("$.nextCursor").isString());
	}

	@Test
	@DisplayName("nextCursor로 요청하면 이어지는 나머지를 응답하고 마지막이면 hasNext는 false, nextCursor는 null")
	void givenNextCursor_whenGetShips_thenReturnsRemainingAndNoNext() throws Exception {
		List<Ship> ships = saveShips();
		String first = mockMvc.perform(get("/api/ships").with(user(admin)))
				.andReturn().getResponse().getContentAsString();
		String nextCursor = JsonPath.read(first, "$.nextCursor");

		mockMvc.perform(get("/api/ships").param("cursor", nextCursor).with(user(admin)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content.length()").value(5))
				.andExpect(jsonPath("$.content[0].id").value(ships.get(20).getId()))
				.andExpect(jsonPath("$.content[4].id").value(ships.get(24).getId()))
				.andExpect(jsonPath("$.hasNext").value(false))
				.andExpect(jsonPath("$.nextCursor").value(nullValue()));
	}

	@ParameterizedTest
	@ValueSource(strings = {"0", "101"})
	@DisplayName("범위를 벗어난 size는 400")
	void givenOutOfRangeSize_whenGetShips_thenReturns400(String size) throws Exception {
		mockMvc.perform(get("/api/ships").param("size", size).with(user(admin)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.size").exists());
	}

	@Test
	@DisplayName("숫자가 아닌 size의 오류 메시지에 내부 타입 정보를 노출하지 않는다")
	void givenNonNumericSize_whenGetShips_thenHidesTypeInfoInMessage() throws Exception {
		mockMvc.perform(get("/api/ships").param("size", "abc").with(user(admin)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.size").value("형식이 올바르지 않습니다."));
	}

	@Test
	@DisplayName("형식이 틀린 cursor는 400")
	void givenMalformedCursor_whenGetShips_thenReturns400() throws Exception {
		mockMvc.perform(get("/api/ships").param("cursor", "abc").with(user(admin)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("INVALID_INPUT"))
				.andExpect(jsonPath("$.fieldErrors.cursor").exists());
	}

	@Test
	@DisplayName("의무사관도 선박 목록을 조회할 수 있다")
	void givenOfficer_whenGetShips_thenReturns200() throws Exception {
		List<Ship> ships = saveShips();
		CustomUserDetails officer = principal(20L, Role.MEDICAL_OFFICER, ships.get(0));

		mockMvc.perform(get("/api/ships").with(user(officer)))
				.andExpect(status().isOk());
	}

	private List<Ship> saveShips() {
		return shipRepository.saveAll(IntStream.rangeClosed(1, 25).mapToObj(n -> new Ship("선박" + n)).toList());
	}

	private MockHttpServletRequestBuilder createRequest(String body) {
		return post("/api/ships").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body);
	}

	private CustomUserDetails principal(Long userId, Role role, Ship ship) {
		User user = new User("login-" + userId, "login-" + userId + "@example.com", "이름", "encoded", role, ship);
		ReflectionTestUtils.setField(user, "id", userId);
		return CustomUserDetails.from(user);
	}
}
