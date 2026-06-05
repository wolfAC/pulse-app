import { formatDate } from "@/utils/formatters";

export const formatReviewDate = (dateValue: number) => {
  return formatDate(dateValue, { includeWeekday: true, includeYear: true });
};
