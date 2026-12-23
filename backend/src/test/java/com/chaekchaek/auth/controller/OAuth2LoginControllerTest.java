package com.chaekchaek.auth.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;

import com.chaekchaek.auth.oauth.OAuthFrontendClient;
import com.chaekchaek.auth.oauth.OAuthFrontendRedirectResolver;
import com.chaekchaek.auth.oauth.OAuthGuestContextService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.Mockito;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;

class OAuth2LoginControllerTest {

    private final OAuthFrontendRedirectResolver redirectResolver =
            Mockito.mock(OAuthFrontendRedirectResolver.class);
    private final OAuthGuestContextService guestContextService =
            Mockito.mock(OAuthGuestContextService.class);
    private final OAuth2LoginController controller =
            new OAuth2LoginController(redirectResolver, guestContextService);

    @Test
    @DisplayName("허용된 프론트 클라이언트를 저장하고 Google 로그인을 시작한다")
    void should_RememberClientAndRedirect_When_ClientIsAllowed() {
        // given
        MockHttpServletRequest request = new MockHttpServletRequest();

        // when
        ResponseEntity<Void> response = controller.googleLogin("local", request);

        // then
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.FOUND);
        assertThat(response.getHeaders().getLocation())
                .hasToString("/oauth2/authorization/google");
        verify(redirectResolver).rememberClient(request, OAuthFrontendClient.LOCAL);
    }

    @Test
    @DisplayName("sub 프론트 클라이언트를 저장하고 Google 로그인을 시작한다")
    void should_RememberSubClientAndRedirect_When_ClientIsSub() {
        // given
        MockHttpServletRequest request = new MockHttpServletRequest();

        // when
        ResponseEntity<Void> response = controller.googleLogin("sub", request);

        // then
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.FOUND);
        assertThat(response.getHeaders().getLocation())
                .hasToString("/oauth2/authorization/google");
        verify(redirectResolver).rememberClient(request, OAuthFrontendClient.SUB);
    }

    @Test
    @DisplayName("preview 프론트 클라이언트를 저장하고 Google 로그인을 시작한다")
    void should_RememberPreviewClientAndRedirect_When_ClientIsPreview() {
        // given
        MockHttpServletRequest request = new MockHttpServletRequest();

        // when
        ResponseEntity<Void> response = controller.googleLogin("preview", request);

        // then
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.FOUND);
        assertThat(response.getHeaders().getLocation())
                .hasToString("/oauth2/authorization/google");
        verify(redirectResolver).rememberClient(request, OAuthFrontendClient.PREVIEW);
    }

    @Test
    @DisplayName("운영 프론트 클라이언트를 저장하고 Google 로그인을 시작한다")
    void should_RememberProductionClientAndRedirect_When_ClientIsProduction() {
        // given
        MockHttpServletRequest request = new MockHttpServletRequest();

        // when
        ResponseEntity<Void> response = controller.googleLogin("prod", request);

        // then
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.FOUND);
        assertThat(response.getHeaders().getLocation())
                .hasToString("/oauth2/authorization/google");
        verify(redirectResolver).rememberClient(request, OAuthFrontendClient.PROD);
    }

    @ParameterizedTest
    @ValueSource(strings = {"attacker", "https://example.org", "//example.org", "preview&client=prod"})
    @DisplayName("허용되지 않은 프론트 클라이언트는 거부한다")
    void should_RejectLogin_When_ClientIsNotAllowed(String client) {
        // given
        MockHttpServletRequest request = new MockHttpServletRequest();

        // when
        ResponseEntity<Void> response = controller.googleLogin(client, request);

        // then
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getHeaders().getLocation()).isNull();
        Mockito.verifyNoInteractions(redirectResolver);
    }
}
