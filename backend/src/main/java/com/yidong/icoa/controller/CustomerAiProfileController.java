package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.CustomerAiAssistantService;
import com.yidong.icoa.service.CustomerAiProfileService;
import com.yidong.icoa.service.DataScopeService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.servlet.http.HttpServletRequest;
import java.util.Map;

@RestController
@RequestMapping("/api/crm/customer-ai")
public class CustomerAiProfileController {
    private final CustomerAiProfileService customerAiProfileService;
    private final CustomerAiAssistantService customerAiAssistantService;
    private final DataScopeService dataScopeService;

    public CustomerAiProfileController(CustomerAiProfileService customerAiProfileService,
                                       CustomerAiAssistantService customerAiAssistantService,
                                       DataScopeService dataScopeService) {
        this.customerAiProfileService = customerAiProfileService;
        this.customerAiAssistantService = customerAiAssistantService;
        this.dataScopeService = dataScopeService;
    }

    @GetMapping("/customers/{id}/profile")
    public ApiResponse<Map<String, Object>> profile(@PathVariable Long id, HttpServletRequest request) {
        return ApiResponse.ok(customerAiProfileService.getProfile(id, dataScopeService.currentUser(request)));
    }

    @PostMapping("/customers/{id}/profile/generate")
    public ApiResponse<Map<String, Object>> generateProfile(@PathVariable Long id,
                                                            @RequestBody(required = false) Map<String, Object> body,
                                                            HttpServletRequest request) {
        boolean force = body == null || !Boolean.FALSE.equals(body.get("force"));
        return ApiResponse.ok(customerAiProfileService.generateProfile(
                id, dataScopeService.currentUser(request), force));
    }

    @PostMapping("/customers/{id}/talk-tracks")
    public ApiResponse<Map<String, Object>> talkTrack(@PathVariable Long id,
                                                      @RequestBody(required = false) Map<String, Object> body,
                                                      HttpServletRequest request) {
        return ApiResponse.ok(customerAiProfileService.generateTalkTrack(
                id, body == null ? Map.of() : body, dataScopeService.currentUser(request)));
    }

    @GetMapping("/customers/{id}/assessment")
    public ApiResponse<Map<String, Object>> assessment(@PathVariable Long id, HttpServletRequest request) {
        return ApiResponse.ok(customerAiAssistantService.assessment(
                id, dataScopeService.currentUser(request)));
    }

    @PostMapping("/customers/{id}/assessment/generate")
    public ApiResponse<Map<String, Object>> generateAssessment(@PathVariable Long id,
                                                               HttpServletRequest request) {
        return ApiResponse.ok(customerAiAssistantService.generateAssessment(
                id, dataScopeService.currentUser(request)));
    }

    @PostMapping("/customers/{id}/assistant/chat")
    public ApiResponse<Map<String, Object>> assistantChat(@PathVariable Long id,
                                                          @RequestBody(required = false) Map<String, Object> body,
                                                          HttpServletRequest request) {
        return ApiResponse.ok(customerAiAssistantService.chat(id, body == null ? Map.of() : body,
                dataScopeService.currentUser(request)));
    }

    @PostMapping("/feedback")
    public ApiResponse<Map<String, Object>> feedback(@RequestBody Map<String, Object> body,
                                                     HttpServletRequest request) {
        return ApiResponse.ok(customerAiProfileService.feedback(body, dataScopeService.currentUser(request)));
    }
}
