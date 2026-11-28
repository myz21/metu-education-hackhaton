// Ekranların kullandığı TanStack Query hook'ları.
// Yükleniyor, hata ve önbellek durumları buradan gelir.

import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "./index";

export const useStudents = () =>
  useQuery({ queryKey: ["students"], queryFn: api.getStudents });

export const useAssignments = (studentId: string) =>
  useQuery({ queryKey: ["assignments", studentId], queryFn: () => api.getAssignments(studentId) });

export const useAssignment = (assignmentId: string) =>
  useQuery({ queryKey: ["assignment", assignmentId], queryFn: () => api.getAssignment(assignmentId) });

export const useAdaptText = () =>
  useMutation({
    mutationFn: ({ text, studentIds }: { text: string; studentIds: string[] }) =>
      api.adaptText(text, studentIds),
  });

export const useSubmitAnswer = (assignmentId: string) =>
  useMutation({
    mutationFn: ({ questionId, selected }: { questionId: string; selected: string }) =>
      api.submitAnswer(assignmentId, questionId, selected),
  });
