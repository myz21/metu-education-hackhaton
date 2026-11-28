// Ekranların kullandığı TanStack Query hook'ları.
// Yükleniyor, hata ve önbellek durumları buradan gelir.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SignRecording } from "../sign/types";
import { api, type AdaptRequest } from "./index";
import type { GameResult } from "./types";

export const useStudents = () =>
  useQuery({ queryKey: ["students"], queryFn: api.getStudents });

export const useClassOverview = () =>
  useQuery({ queryKey: ["class-overview"], queryFn: api.getClassOverview });

export const useStudentDetail = (studentId: string) =>
  useQuery({ queryKey: ["student", studentId], queryFn: () => api.getStudentDetail(studentId) });

export const useAssignments = (studentId: string) =>
  useQuery({ queryKey: ["assignments", studentId], queryFn: () => api.getAssignments(studentId) });

export const useAssignment = (assignmentId: string) =>
  useQuery({ queryKey: ["assignment", assignmentId], queryFn: () => api.getAssignment(assignmentId) });

export const useProgress = (studentId: string) =>
  useQuery({ queryKey: ["progress", studentId], queryFn: () => api.getProgress(studentId) });

export const useWords = (studentId: string) =>
  useQuery({ queryKey: ["words", studentId], queryFn: () => api.getWords(studentId) });

export const usePracticeSign = (studentId: string) =>
  useMutation({
    mutationFn: ({ root, frames }: { root: string; frames: SignRecording }) => api.practiceSign(studentId, root, frames),
  });

export const useRewards = (studentId: string) =>
  useQuery({ queryKey: ["rewards", studentId], queryFn: () => api.getRewards(studentId) });

export const useRecordGame = (studentId: string) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (result: GameResult) => api.recordGame(studentId, result),
    onSuccess: (r) => client.setQueryData(["rewards", studentId], r.rewards),
  });
};

export const useAdaptText = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (request: AdaptRequest) => api.adaptText(request),
    // Önizleme sayfası sonucu önbellekten okur, sayfa yenilenirse sunucudan ister.
    onSuccess: (result) => client.setQueryData(["adaptation", result.textId], result),
  });
};

export const useAdaptation = (textId: string) =>
  useQuery({ queryKey: ["adaptation", textId], queryFn: () => api.getAdaptation(textId) });

export const usePublishAdaptation = () =>
  useMutation({ mutationFn: (textId: string) => api.publishAdaptation(textId) });

export const useReportWordTap = (assignmentId: string) =>
  useMutation({ mutationFn: (root: string) => api.reportWordTap(assignmentId, root) });

export const useSubmitAnswer = (assignmentId: string) =>
  useMutation({
    mutationFn: ({ questionId, selected }: { questionId: string; selected: string }) =>
      api.submitAnswer(assignmentId, questionId, selected),
  });

export const useSubmitSignAnswer = (assignmentId: string) =>
  useMutation({
    mutationFn: ({ questionId, frames }: { questionId: string; frames: SignRecording }) =>
      api.submitSignAnswer(assignmentId, questionId, frames),
  });
