package com.decisionhub.config;

import com.decisionhub.service.AuditService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Logs each API call that reaches a controller. Bodies and query strings are never stored. */
@Configuration
public class RequestLogConfig implements WebMvcConfigurer {
    private final AuditService audit;
    private final boolean enabled;

    public RequestLogConfig(AuditService audit, @Value("${app.request-logging.enabled:true}") boolean enabled) {
        this.audit = audit;
        this.enabled = enabled;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        if (!enabled) return;
        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public void afterCompletion(HttpServletRequest request, HttpServletResponse response,
                                        Object handler, Exception error) {
                if (!(handler instanceof HandlerMethod method)) return;
                int status = error != null ? 500 : response.getStatus();
                var user = request.getUserPrincipal();
                try {
                    audit.recordRequest(user == null ? "anonymous" : user.getName(),
                            method.getBeanType().getSimpleName(),
                            method.getMethod().getName() + "() " + request.getMethod() + " "
                                    + request.getRequestURI() + " returned " + status,
                            status >= 500 ? "ERROR" : status >= 400 ? "WARN" : "INFO",
                            request.getRemoteAddr());
                } catch (RuntimeException failure) {
                    LoggerFactory.getLogger(RequestLogConfig.class).warn("Could not save request log", failure);
                }
            }
        }).addPathPatterns("/api/**").excludePathPatterns("/api/admin/audit-logs");
    }
}