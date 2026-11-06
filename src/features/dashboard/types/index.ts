export interface AppSidebarProps {
  currentEmail: string | null;
}

export interface GoalsProgressProps {
  currentEmail: string;
}

export interface HealthSummaryProps {
  currentEmail: string;
}

export interface ProductivityScoreCardProps {
  currentEmail: string;
}

export interface SpendingTrendChartProps {
  currentEmail: string;
}

export interface WeeklyActivityChartProps {
  currentEmail: string;
}

export interface TopNavbarProps {
  onSearchOpen: () => void;
  currentEmail: string;
  /** Mobile: the header itself hosts the search input while search is open. */
  searchOpen: boolean;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  onSearchClose: () => void;
}

export interface FinanceScoreCardProps {
  currentEmail: string;
}
