import { formatDate } from "@/utils/formatters";

export const formatReviewDate = (dateValue: string) => {
  return formatDate(dateValue, { includeWeekday: true, includeYear: true });
};
