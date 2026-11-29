// Ekranların kullandığı TanStack Query hook'ları.
// Yükleniyor, hata ve önbellek durumları buradan gelir.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SignRecording } from "../sign/types";
import { api, type AdaptRequest } from "./index";
import type { SuffixActivity, SuffixAnswer, TidBridge } from "./suffixTypes";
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

export const usePublishAdaptation = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (textId: string) => api.publishAdaptation(textId),
    // Yeni ödev öğrenci anasayfalarında ve sınıf panelinde hemen görünsün
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["assignments"] });
      client.invalidateQueries({ queryKey: ["class-overview"] });
    },
  });
};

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

// --- Ek Köprüsü ---

export const useSuffixes = () =>
  useQuery({ queryKey: ["suffixes"], queryFn: api.getSuffixes, staleTime: 60_000 });

export const useStudentSuffixes = (studentId: string) =>
  useQuery({ queryKey: ["student-suffixes", studentId], queryFn: () => api.getStudentSuffixes(studentId) });

export const useSuffixReport = (studentId: string) =>
  useQuery({ queryKey: ["suffix-report", studentId], queryFn: () => api.getSuffixReport(studentId) });

export const useClassSuffixReport = () =>
  useQuery({ queryKey: ["class-suffix-report"], queryFn: api.getClassSuffixReport });

/** Ek durumları değişince öğrenci ve öğretmen ekranları yeniden çeksin */
function useInvalidateSuffixes() {
  const client = useQueryClient();
  return (studentId: string) => {
    client.invalidateQueries({ queryKey: ["student-suffixes", studentId] });
    client.invalidateQueries({ queryKey: ["suffix-report", studentId] });
    client.invalidateQueries({ queryKey: ["class-suffix-report"] });
  };
}

export const useIntroduceSuffix = (studentId: string) => {
  const invalidate = useInvalidateSuffixes();
  return useMutation({
    mutationFn: (code: string) => api.introduceSuffix(studentId, code),
    onSuccess: () => invalidate(studentId),
  });
};

export const useUnlockSuffix = (studentId: string) => {
  const invalidate = useInvalidateSuffixes();
  return useMutation({
    mutationFn: (code: string) => api.unlockSuffix(studentId, code),
    onSuccess: () => invalidate(studentId),
  });
};

export const useReorderSuffixes = (studentId: string) => {
  const invalidate = useInvalidateSuffixes();
  return useMutation({
    mutationFn: (codes: string[]) => api.reorderSuffixes(studentId, codes),
    onSuccess: () => invalidate(studentId),
  });
};

export const useUpdateBridge = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ code, bridge }: { code: string; bridge: TidBridge }) => api.updateBridge(code, bridge),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["suffixes"] });
      client.invalidateQueries({ queryKey: ["suffix-report"] });
    },
  });
};

export const useSuffixExercise = (studentId: string, type: SuffixActivity, code?: string, round = 0) =>
  useQuery({
    queryKey: ["suffix-exercise", studentId, type, code ?? "", round],
    queryFn: () => api.generateSuffixExercise(studentId, type, code),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: false,
  });

export const useAnswerSuffixExercise = (studentId: string) => {
  const invalidate = useInvalidateSuffixes();
  return useMutation({
    mutationFn: ({ exerciseId, answer }: { exerciseId: string; answer: SuffixAnswer }) =>
      api.answerSuffixExercise(exerciseId, answer),
    onSuccess: () => invalidate(studentId),
  });
};

export const useRecognizeSuffixSigns = () =>
  useMutation({
    mutationFn: ({ exerciseId, frames }: { exerciseId: string; frames: SignRecording }) =>
      api.recognizeSuffixSigns(exerciseId, frames),
  });
