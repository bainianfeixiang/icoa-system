package com.yidong.icoa.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;

class CustomerAiAssistantServiceTest {

    @Test
    void assessmentKeepsDeterministicScoreAndEvidenceSignals() {
        CustomerAiAssistantService service = new CustomerAiAssistantService(
                null, null, null, null, new ObjectMapper());
        Map<String, Object> profile = Map.of(
                "id", 12L,
                "score", 78,
                "grade", "优先培育",
                "confidence", 0.73,
                "assessmentConclusion", "需求基本明确，决策角色仍需确认。",
                "positiveSignals", List.of("意向业务已记录"),
                "riskSignals", List.of("决策角色尚未确认"),
                "evidenceIds", List.of("E001", "E002"));

        Map<String, Object> result = service.assessmentFromProfile(profile);

        assertEquals(78, result.get("score"));
        assertEquals("优先培育", result.get("grade"));
        assertEquals(List.of("决策角色尚未确认"), result.get("riskSignals"));
        assertEquals(List.of("E001", "E002"), result.get("evidenceIds"));
    }

    @Test
    void assessmentFallsBackToProfileSummaryAndOpportunityLevel() {
        CustomerAiAssistantService service = new CustomerAiAssistantService(
                null, null, null, null, new ObjectMapper());
        Map<String, Object> result = service.assessmentFromProfile(Map.of(
                "summary", "当前资料有限。",
                "opportunityLevel", "持续跟进"));

        assertEquals("当前资料有限。", result.get("assessmentConclusion"));
        assertEquals("持续跟进", result.get("grade"));
    }
}
