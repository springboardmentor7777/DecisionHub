package com.decisionhub;

import com.decisionhub.service.ActivityLog;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
@RequiredArgsConstructor
public class ActivityLogConfig implements WebMvcConfigurer {

    private final ObjectProvider<ActivityLog> activity;

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public void afterCompletion(HttpServletRequest request, HttpServletResponse response,
                                        Object handler, Exception ex) {
                // Refused requests are recorded by the access-denied handler in SecurityConfig.
                if (request.getDispatcherType() == DispatcherType.ERROR || ex instanceof AccessDeniedException) {
                    return;
                }
                activity.ifAvailable(log -> log.record(request, ex == null ? response.getStatus() : 500));
            }
        }).addPathPatterns("/api/**");
    }
}
