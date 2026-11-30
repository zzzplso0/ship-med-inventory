package com.shipmed.shipmed.global.security;

import com.shipmed.shipmed.FixedClockConfiguration;
import com.shipmed.shipmed.TestcontainersConfiguration;
import com.shipmed.shipmed.domain.medication.entity.Medication;
import com.shipmed.shipmed.domain.medication.repository.MedicationRepository;
import com.shipmed.shipmed.domain.ship.entity.Ship;
import com.shipmed.shipmed.domain.ship.repository.ShipRepository;
import com.shipmed.shipmed.domain.stock.repository.StockLotRepository;
import com.shipmed.shipmed.domain.user.entity.Role;
import com.shipmed.shipmed.domain.user.entity.User;
import com.shipmed.shipmed.domain.user.repository.UserRepository;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import java.util.Arrays;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

// .with(csrf())는 테스트용 저장소로 토큰 검증을 건너뛰므로, 여기서는 쿠키를 받아 헤더에 담는 실제 흐름으로 요청한다.
// .with(csrf())는 공유 컨텍스트의 CsrfFilter 저장소를 테스트용으로 바꿔 두므로, 앞선 테스트의 영향을 받지 않게 새 컨텍스트로 시작한다.
// 오늘 = 2026-07-22(UTC). FixedClockConfiguration.
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfiguration.class})
@DirtiesContext(classMode = DirtiesContext.ClassMode.BEFORE_CLASS)
@Transactional
@SpringBootTest
class CsrfIntegrationTest {

	private static final String LOGIN_ID = "officer_1";
	private static final String PASSWORD = "Abc123!@";
	private static final String CSRF_COOKIE = "XSRF-TOKEN";
	private static final String CSRF_HEADER = "X-XSRF-TOKEN";

	@Autowired
	private WebApplicationContext context;

	@Autowired
	private ShipRepository shipRepository;

	@Autowired
	private MedicationRepository medicationRepository;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private StockLotRepository stockLotRepository;

	@Autowired
	private PasswordEncoder passwordEncoder;

	private MockMvc mockMvc;
	private Ship ship;
	private Medication medication;

	@BeforeEach
	void setUp() {
		mockMvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();

		ship = shipRepository.save(new Ship("선박"));
		medication = medicationRepository.save(new Medication("아스피린", null, "정"));
		userRepository.save(new User(LOGIN_ID, LOGIN_ID + "@example.com", "의무사관", passwordEncoder.encode(PASSWORD), Role.MEDICAL_OFFICER, ship));
	}

	@Test
	@DisplayName("로그인한 의무사관이 토큰 없이 입고하면 403이고 로트가 생기지 않는다")
	void givenLoggedIn_whenReceiveWithoutToken_thenReturns403() throws Exception {
		MvcResult login = login(issueToken());
		MockHttpSession session = (MockHttpSession) login.getRequest().getSession(false);

		mockMvc.perform(receive().session(session))
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.error").value("ACCESS_DENIED"));

		assertThat(stockLotRepository.count()).isZero();
	}

	@Test
	@DisplayName("토큰 없이 로그인하면 403이고, 세션 없이 토큰 없이 입고해도 401이 아니라 403")
	void givenNoToken_whenLoginOrReceive_thenReturns403() throws Exception {
		mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(loginBody()))
				.andExpect(status().isForbidden());

		mockMvc.perform(receive())
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.error").value("ACCESS_DENIED"));
	}

	@Test
	@DisplayName("로그인하면 토큰이 바뀌어 로그인 전 토큰은 403, 로그인 응답의 새 토큰은 201")
	void givenLoggedIn_whenReceiveWithOldOrNewToken_thenOldIs403AndNewIs201() throws Exception {
		Cookie before = issueToken();
		MvcResult login = login(before);
		MockHttpSession session = (MockHttpSession) login.getRequest().getSession(false);
		Cookie after = csrfCookie(login);

		assertThat(after.getValue()).isNotEqualTo(before.getValue());

		// 브라우저는 로그인 응답으로 쿠키가 새 토큰으로 바뀐다. 로그인 전 값을 헤더에 담으면 쿠키와 달라 거부된다.
		mockMvc.perform(receive().session(session).cookie(after).header(CSRF_HEADER, before.getValue()))
				.andExpect(status().isForbidden());

		mockMvc.perform(receive().session(session).cookie(after).header(CSRF_HEADER, after.getValue()))
				.andExpect(status().isCreated());
	}

	// 첫 GET 응답에 토큰 쿠키가 내려온다(미로그인 401이어도).
	private Cookie issueToken() throws Exception {
		MvcResult result = mockMvc.perform(get("/api/auth/me"))
				.andExpect(status().isUnauthorized())
				.andReturn();
		return csrfCookie(result);
	}

	private MvcResult login(Cookie token) throws Exception {
		return mockMvc.perform(post("/api/auth/login")
						.cookie(token).header(CSRF_HEADER, token.getValue())
						.contentType(MediaType.APPLICATION_JSON).content(loginBody()))
				.andExpect(status().isOk())
				.andReturn();
	}

	// 로그인 응답에는 기존 토큰을 지우는 빈 쿠키와 새 토큰 쿠키가 함께 있으므로, 값이 있는 마지막 쿠키를 쓴다.
	private Cookie csrfCookie(MvcResult result) {
		return Arrays.stream(result.getResponse().getCookies())
				.filter(cookie -> cookie.getName().equals(CSRF_COOKIE) && !cookie.getValue().isEmpty())
				.reduce((first, second) -> second)
				.orElseThrow();
	}

	private MockHttpServletRequestBuilder receive() {
		String body = """
				{"medicationId":%d,"lotNumber":"L-001","quantity":10,"expiryDate":"2027-01-31","receivedAt":"2026-03-01T09:00:00Z"}
				""".formatted(medication.getId());
		return post("/api/ships/" + ship.getId() + "/lots").contentType(MediaType.APPLICATION_JSON).content(body);
	}

	private String loginBody() {
		return "{\"loginId\":\"%s\",\"password\":\"%s\"}".formatted(LOGIN_ID, PASSWORD);
	}
}
