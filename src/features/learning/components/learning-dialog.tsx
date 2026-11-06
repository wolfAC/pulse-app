"use client";
import { Button } from "@/components/ui/button";
import { ChipInput } from "@/components/ui/ChipInput";
import { DateFilter } from "@/components/ui/date-filter";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NavTabs } from "@/components/ui/nav-tabs";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  ARCHITECTURE_DOMAIN_SUGGESTIONS,
  ARTICLE_SOURCE_SUGGESTIONS,
  CERTIFICATION_PROVIDER_SUGGESTIONS,
  COURSE_PLATFORM_SUGGESTIONS,
  DRILL_PLATFORM_SUGGESTIONS,
  LEARNING_DEFAULT_STATUS,
  LEARNING_STATUS_OPTIONS,
  MENTORING_PLATFORM_SUGGESTIONS,
  PODCAST_PLATFORM_SUGGESTIONS,
  PROBLEM_SOLVING_CATEGORY_SUGGESTIONS,
  PROBLEM_SOLVING_PLATFORM_SUGGESTIONS,
  PROJECT_DOMAIN_SUGGESTIONS,
  RESEARCH_SOURCE_SUGGESTIONS,
  SKILL_PRACTICE_FREQUENCY_SUGGESTIONS,
  SKILL_PRACTICE_LEVEL_SUGGESTIONS,
  SKILL_PRACTICE_PLATFORM_SUGGESTIONS,
  TAG_SUGGESTIONS,
  VIDEO_PLATFORM_SUGGESTIONS,
  WORKSHOP_ORGANISER_SUGGESTIONS,
} from "@/features/learning/constants";
import { LearningItem, LearningItemType } from "@/features/learning/types";
import { cn } from "@/lib/utils";
import {
  learningItemSchema,
  type LearningItemInput,
} from "@/lib/validation/schemas/learning.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Award,
  BookOpen,
  BrainCircuit,
  FileSearch,
  FolderKanban,
  GraduationCap,
  Handshake,
  Mic,
  Network,
  Newspaper,
  Play,
  Repeat,
  Tag,
  Users,
  type LucideIcon,
} from "lucide-react";
import * as React from "react";
import { useState } from "react";
import {
  Control,
  Controller,
  FieldError,
  SubmitHandler,
  useForm,
} from "react-hook-form";
import { ContextPicker } from "@/components/ui/context-picker";
import { usePrefs } from "@/lib/prefs/usePrefs";

const TYPE_CONFIG: Record<
  LearningItemType,
  { label: string; icon: LucideIcon }
> = {
  course: { label: "Course", icon: GraduationCap },
  book: { label: "Book", icon: BookOpen },
  certification: { label: "Certification", icon: Award },
  video: { label: "Video", icon: Play },
  workshop: { label: "Workshop", icon: Users },
  "skill-practice": { label: "Skill Practice", icon: Repeat },
  drill: { label: "Drill", icon: Repeat },
  project: { label: "Project", icon: FolderKanban },
  research: { label: "Research", icon: FileSearch },
  "problem-solving": { label: "Problem Solving", icon: BrainCircuit },
  "architecture-design": { label: "Architecture", icon: Network },
  podcast: { label: "Podcast", icon: Mic },
  article: { label: "Article", icon: Newspaper },
  mentoring: { label: "Mentoring", icon: Handshake },
  custom: { label: "Custom", icon: Tag },
};

const FIRST_PAGE_TYPES = (Object.keys(TYPE_CONFIG) as LearningItemType[]).slice(
  0,
  6,
);

// ---------------------------------------------------------------------------
// Shared Progress-tab field controls — the type-specific numeric/date/rating
// fields below all follow the same Controller+error-message shape as the
// existing course/book/drill blocks; factored out so wiring the remaining
// schema-defined-but-unused fields (video, certification, skill-practice,
// problem-solving, workshop, course/book/project dates, rating) doesn't mean
// copy-pasting that ~50-line block another dozen times.
// ---------------------------------------------------------------------------

function NumberField({
  control,
  errors,
  name,
  label,
  placeholder,
}: {
  control: Control<LearningItemInput>;
  errors: Record<string, FieldError | undefined>;
  name: string;
  label: string;
  placeholder: string;
}) {
  const error = errors[name];
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Controller
        control={control}
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        name={name as any}
        render={({ field }) => (
          <div className="space-y-1">
            <Input
              id={name}
              type="number"
              value={field.value ?? ""}
              onChange={(e) =>
                field.onChange(
                  e.target.value === "" ? undefined : Number(e.target.value),
                )
              }
              placeholder={placeholder}
              aria-invalid={!!error && !!field.value}
              aria-describedby={
                error && !!field.value ? `${name}-error` : undefined
              }
            />
            {error && !!field.value && (
              <p
                id={`${name}-error`}
                role="alert"
                className="text-xs text-destructive"
              >
                {error.message}
              </p>
            )}
          </div>
        )}
      />
    </div>
  );
}

function LearningDateField({
  control,
  errors,
  name,
  label,
}: {
  control: Control<LearningItemInput>;
  errors: Record<string, FieldError | undefined>;
  name: string;
  label: string;
}) {
  const error = errors[name];
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Controller
        control={control}
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        name={name as any}
        render={({ field }) => (
          <div className="space-y-1">
            <DateFilter
              id={name}
              variant="full"
              value={
                field.value
                  ? new Date(field.value as number).toISOString().split("T")[0]
                  : ""
              }
              onChange={(val) =>
                field.onChange(val ? new Date(val).getTime() : undefined)
              }
              ariaInvalid={!!error && !!field.value}
              ariaDescribedby={
                error && !!field.value ? `${name}-error` : undefined
              }
            />
            {error && !!field.value && (
              <p
                id={`${name}-error`}
                role="alert"
                className="text-xs text-destructive"
              >
                {error.message}
              </p>
            )}
          </div>
        )}
      />
    </div>
  );
}

function RatingField({
  control,
  errors,
}: {
  control: Control<LearningItemInput>;
  errors: Record<string, FieldError | undefined>;
}) {
  const error = errors.rating;
  return (
    <div className="space-y-2">
      <Label htmlFor="rating">Rating</Label>
      <Controller
        control={control}
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        name={"rating" as any}
        render={({ field }) => (
          <div className="space-y-1">
            <Select
              value={field.value ? String(field.value) : ""}
              onValueChange={(v) => field.onChange(v ? Number(v) : undefined)}
            >
              <SelectTrigger
                id="rating"
                aria-invalid={!!error && !!field.value}
                aria-describedby={
                  error && !!field.value ? "rating-error" : undefined
                }
              >
                <SelectValue placeholder="Rate 1-5" />
              </SelectTrigger>
              <SelectContent>
                {[1, 2, 3, 4, 5].map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n} {n === 1 ? "star" : "stars"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {error && !!field.value && (
              <p
                id="rating-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {error.message}
              </p>
            )}
          </div>
        )}
      />
    </div>
  );
}

function TextField({
  control,
  errors,
  name,
  label,
  placeholder,
}: {
  control: Control<LearningItemInput>;
  errors: Record<string, FieldError | undefined>;
  name: string;
  label: string;
  placeholder: string;
}) {
  const error = errors[name];
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Controller
        control={control}
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        name={name as any}
        render={({ field }) => (
          <div className="space-y-1">
            <Input
              id={name}
              value={(field.value as string) ?? ""}
              onChange={field.onChange}
              onBlur={field.onBlur}
              placeholder={placeholder}
              aria-invalid={!!error && !!field.value}
              aria-describedby={
                error && !!field.value ? `${name}-error` : undefined
              }
            />
            {error && !!field.value && (
              <p
                id={`${name}-error`}
                role="alert"
                className="text-xs text-destructive"
              >
                {error.message}
              </p>
            )}
          </div>
        )}
      />
    </div>
  );
}

interface LearningDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item?: LearningItem;
  onSave: (data: LearningItemInput) => Promise<void>;
}

function LearningDialogInner({
  open,
  onOpenChange,
  item,
  onSave,
}: LearningDialogProps) {
  const [activeTab, setActiveTab] = useState<"details" | "progress">("details");
  const [showAllTypes, setShowAllTypes] = useState(
    () => !!item && !FIRST_PAGE_TYPES.includes(item.type),
  );
  const activeContext = usePrefs((p) => p.activeContext).data ?? "all";
  const defaultContext = (item?.context ??
    (activeContext === "all" ? "personal" : activeContext)) as
    | "work"
    | "personal";
  const [learningContext, setLearningContext] = useState<"work" | "personal">(
    defaultContext,
  );

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { isValid, isSubmitting, errors },
  } = useForm<LearningItemInput>({
    resolver: zodResolver(learningItemSchema),
    defaultValues: {
      type: item?.type || "course",
      title: item?.title || "",
      status: (item?.status ||
        LEARNING_DEFAULT_STATUS[
          item?.type || "course"
        ]) as unknown as LearningItemInput["status"],
      tags: item?.tags || [],
      notes: item?.notes || "",
      platform: item?.platform || "",
      url: item?.url || "",
      author: item?.author || "",
      provider: item?.provider || "",
      organiser: item?.organiser || "",
      source: item?.source || "",
      domain: item?.domain || "",
      customTypeName: item?.customTypeName || "",
      difficulty: item?.difficulty || "medium",
      // Progress-tab numeric/date/rating fields — previously omitted here,
      // so editing an existing item always showed these blank regardless of
      // what was actually saved (defaultValues is only read once per mount,
      // and this form has no reset()-based hydration effect like some of
      // the other dialogs in this app).
      totalHours: item?.totalHours,
      completedHours: item?.completedHours,
      totalPages: item?.totalPages,
      currentPage: item?.currentPage,
      totalReps: item?.totalReps,
      completedReps: item?.completedReps,
      durationMins: item?.durationMins,
      watchedMins: item?.watchedMins,
      studyHours: item?.studyHours,
      score: item?.score,
      targetScore: item?.targetScore,
      totalSessions: item?.totalSessions,
      timeSpentMins: item?.timeSpentMins,
      rating: item?.rating,
      startDate: item?.startDate,
      completedDate: item?.completedDate,
      examDate: item?.examDate,
      eventDate: item?.eventDate,
    } as any, // eslint-disable-line @typescript-eslint/no-explicit-any
    mode: "onChange",
  });

  const currentType = watch("type");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const onSubmit: SubmitHandler<any> = async (data) => {
    try {
      await onSave({ ...data, context: learningContext });
      setShowAllTypes(false);
      onOpenChange?.(false);
    } catch {
      // Error already toasted by the save handler; keep dialog open
    }
  };

  const tabs = [
    { value: "details" as const, label: "Details" },
    { value: "progress" as const, label: "Progress & Notes" },
  ] satisfies { value: "details" | "progress"; label: React.ReactNode }[];

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent
        className="max-w-lg flex flex-col h-[90vh] p-0 gap-0"
        showCloseButton={true}
      >
        <ResponsiveDialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b">
          <DialogTitle>
            {item ? "Edit Learning Item" : "Create Learning Item"}
          </DialogTitle>
          <DialogDescription>
            {item
              ? "Update details, status and notes for this resource."
              : "Track a new course, book, certification or skill."}
          </DialogDescription>
        </ResponsiveDialogHeader>
        <form
          id="learning-dialog-form"
          onSubmit={handleSubmit(onSubmit)}
          className="flex-1 overflow-y-auto px-6 py-4 space-y-5"
        >
          <NavTabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as "details" | "progress")}
            tabs={tabs}
            fullWidthOnMobile
          />

          {activeTab === "details" && (
            <div className="mt-4 space-y-4">
              <div className="space-y-2">
                <Label>Context</Label>
                <ContextPicker
                  value={learningContext}
                  onChange={setLearningContext}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Controller
                  control={control}
                  name="title"
                  render={({ field }) => (
                    <div className="space-y-1">
                      <Input
                        {...field}
                        id="title"
                        placeholder="e.g. Advanced React Patterns"
                        maxLength={100}
                        aria-invalid={!!errors.title && !!field.value}
                        aria-describedby={
                          errors.title && field.value
                            ? "title-error"
                            : undefined
                        }
                      />
                      {errors.title && field.value && (
                        <p
                          id="title-error"
                          role="alert"
                          className="text-xs text-destructive"
                        >
                          {errors.title.message}
                        </p>
                      )}
                    </div>
                  )}
                />
              </div>

              <div className="space-y-2">
                <Label>Category</Label>
                <div
                  className="grid grid-cols-2 md:grid-cols-3 gap-2"
                  role="radiogroup"
                  aria-label="Item type"
                >
                  {(Object.keys(TYPE_CONFIG) as LearningItemType[])
                    .slice(0, showAllTypes ? undefined : 6)
                    .map((type) => {
                      const Icon = TYPE_CONFIG[type].icon;
                      const isActive = currentType === type;
                      return (
                        <button
                          key={type}
                          type="button"
                          role="radio"
                          aria-checked={isActive}
                          onClick={() => {
                            setValue("type", type, { shouldValidate: true });
                            setValue(
                              "status",
                              LEARNING_DEFAULT_STATUS[
                                type
                              ] as LearningItemInput["status"],
                              { shouldValidate: true },
                            );
                          }}
                          className={cn(
                            "pressable flex min-h-11 items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors ease-ios",
                            isActive
                              ? "border-primary bg-primary/12 text-primary-emphasis"
                              : "border-border text-muted-foreground hover:border-primary/40 hover:bg-foreground/[0.04]",
                          )}
                        >
                          <div
                            className={cn(
                              "flex size-6 shrink-0 items-center justify-center rounded-lg",
                              isActive ? "bg-primary/12" : "bg-foreground/[0.06]",
                            )}
                          >
                            <Icon className="size-3.5" aria-hidden="true" />
                          </div>
                          <span className="text-xs font-medium truncate">
                            {TYPE_CONFIG[type].label}
                          </span>
                        </button>
                      );
                    })}
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllTypes((v) => !v)}
                  className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showAllTypes
                    ? "Show less"
                    : `View more (${Object.keys(TYPE_CONFIG).length - 6} more)`}
                </button>
              </div>

              {/* Dynamic Fields based on type */}
              <div className="space-y-4">
                {currentType === "course" && (
                  <>
                    <Controller
                      control={control}
                      name="platform"
                      render={({ field }) => (
                        <FormItemWrapper label="Platform">
                          <ChipInput
                            value={field.value || ""}
                            onChange={field.onChange}
                            suggestions={COURSE_PLATFORM_SUGGESTIONS}
                          />
                        </FormItemWrapper>
                      )}
                    />
                    <div className="space-y-2">
                      <Label htmlFor="url">URL</Label>
                      <Controller
                        control={control}
                        name="url"
                        render={({ field }) => (
                          <div className="space-y-1">
                            <Input
                              {...field}
                              id="url"
                              placeholder="https://..."
                              aria-invalid={
                                !!(
                                  errors as Record<
                                    string,
                                    FieldError | undefined
                                  >
                                ).url && !!field.value
                              }
                              aria-describedby={
                                (
                                  errors as Record<
                                    string,
                                    FieldError | undefined
                                  >
                                ).url && field.value
                                  ? "url-error"
                                  : undefined
                              }
                            />
                            {(errors as Record<string, FieldError | undefined>)
                              .url && field.value && (
                              <p
                                id="url-error"
                                role="alert"
                                className="text-xs text-destructive"
                              >
                                {
                                  (
                                    errors as Record<
                                      string,
                                      FieldError | undefined
                                    >
                                  ).url?.message
                                }
                              </p>
                            )}
                          </div>
                        )}
                      />
                    </div>
                  </>
                )}

                {currentType === "book" && (
                  <div className="space-y-2">
                    <Label htmlFor="author">Author</Label>
                    <Controller
                      control={control}
                      name="author"
                      render={({ field }) => (
                        <div className="space-y-1">
                          <Input
                            {...field}
                            id="author"
                            placeholder="Author name"
                            aria-invalid={
                              !!(
                                errors as Record<string, FieldError | undefined>
                              ).author && !!field.value
                            }
                            aria-describedby={
                              (errors as Record<string, FieldError | undefined>)
                                .author && field.value
                                ? "author-error"
                                : undefined
                            }
                          />
                          {(errors as Record<string, FieldError | undefined>)
                            .author && field.value && (
                            <p
                              id="author-error"
                              role="alert"
                              className="text-xs text-destructive"
                            >
                              {
                                (
                                  errors as Record<
                                    string,
                                    FieldError | undefined
                                  >
                                ).author?.message
                              }
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </div>
                )}

                {currentType === "certification" && (
                  <Controller
                    control={control}
                    name="provider"
                    render={({ field }) => (
                      <FormItemWrapper label="Provider">
                        <ChipInput
                          value={field.value || ""}
                          onChange={field.onChange}
                          suggestions={CERTIFICATION_PROVIDER_SUGGESTIONS}
                        />
                      </FormItemWrapper>
                    )}
                  />
                )}

                {currentType === "video" && (
                  <>
                    <Controller
                      control={control}
                      name="platform"
                      render={({ field }) => (
                        <FormItemWrapper label="Platform">
                          <ChipInput
                            value={field.value || ""}
                            onChange={field.onChange}
                            suggestions={VIDEO_PLATFORM_SUGGESTIONS}
                          />
                        </FormItemWrapper>
                      )}
                    />
                    <div className="space-y-2">
                      <Label htmlFor="url">URL</Label>
                      <Controller
                        control={control}
                        name="url"
                        render={({ field }) => (
                          <div className="space-y-1">
                            <Input
                              {...field}
                              id="url"
                              placeholder="https://..."
                              aria-invalid={
                                !!(
                                  errors as Record<
                                    string,
                                    FieldError | undefined
                                  >
                                ).url && !!field.value
                              }
                              aria-describedby={
                                (
                                  errors as Record<
                                    string,
                                    FieldError | undefined
                                  >
                                ).url && field.value
                                  ? "url-error"
                                  : undefined
                              }
                            />
                            {(errors as Record<string, FieldError | undefined>)
                              .url && field.value && (
                              <p
                                id="url-error"
                                role="alert"
                                className="text-xs text-destructive"
                              >
                                {
                                  (
                                    errors as Record<
                                      string,
                                      FieldError | undefined
                                    >
                                  ).url?.message
                                }
                              </p>
                            )}
                          </div>
                        )}
                      />
                    </div>
                  </>
                )}

                {currentType === "workshop" && (
                  <Controller
                    control={control}
                    name="organiser"
                    render={({ field }) => (
                      <FormItemWrapper label="Organiser">
                        <ChipInput
                          value={field.value || ""}
                          onChange={field.onChange}
                          suggestions={WORKSHOP_ORGANISER_SUGGESTIONS}
                        />
                      </FormItemWrapper>
                    )}
                  />
                )}

                {currentType === "skill-practice" && (
                  <div className="space-y-4">
                    <Controller
                      control={control}
                      name="platform"
                      render={({ field }) => (
                        <FormItemWrapper label="Platform">
                          <ChipInput
                            value={field.value || ""}
                            onChange={field.onChange}
                            suggestions={SKILL_PRACTICE_PLATFORM_SUGGESTIONS}
                          />
                        </FormItemWrapper>
                      )}
                    />
                    <Controller
                      control={control}
                      name="currentLevel"
                      render={({ field }) => (
                        <FormItemWrapper label="Current Level">
                          <ChipInput
                            value={field.value || ""}
                            onChange={field.onChange}
                            suggestions={SKILL_PRACTICE_LEVEL_SUGGESTIONS}
                          />
                        </FormItemWrapper>
                      )}
                    />
                    <Controller
                      control={control}
                      name="practiceFrequency"
                      render={({ field }) => (
                        <FormItemWrapper label="Frequency">
                          <ChipInput
                            value={field.value || ""}
                            onChange={field.onChange}
                            suggestions={SKILL_PRACTICE_FREQUENCY_SUGGESTIONS}
                          />
                        </FormItemWrapper>
                      )}
                    />
                  </div>
                )}

                {currentType === "drill" && (
                  <Controller
                    control={control}
                    name="platform"
                    render={({ field }) => (
                      <FormItemWrapper label="Platform">
                        <ChipInput
                          value={field.value || ""}
                          onChange={field.onChange}
                          suggestions={DRILL_PLATFORM_SUGGESTIONS}
                        />
                      </FormItemWrapper>
                    )}
                  />
                )}

                {currentType === "project" && (
                  <>
                    <Controller
                      control={control}
                      name="domain"
                      render={({ field }) => (
                        <FormItemWrapper label="Domain">
                          <ChipInput
                            value={field.value || ""}
                            onChange={field.onChange}
                            suggestions={PROJECT_DOMAIN_SUGGESTIONS}
                          />
                        </FormItemWrapper>
                      )}
                    />
                    <div className="space-y-2">
                      <Label htmlFor="url">URL</Label>
                      <Controller
                        control={control}
                        name="url"
                        render={({ field }) => (
                          <div className="space-y-1">
                            <Input
                              {...field}
                              id="url"
                              placeholder="https://..."
                              aria-invalid={
                                !!(
                                  errors as Record<
                                    string,
                                    FieldError | undefined
                                  >
                                ).url && !!field.value
                              }
                              aria-describedby={
                                (
                                  errors as Record<
                                    string,
                                    FieldError | undefined
                                  >
                                ).url && field.value
                                  ? "url-error"
                                  : undefined
                              }
                            />
                            {(errors as Record<string, FieldError | undefined>)
                              .url && field.value && (
                              <p
                                id="url-error"
                                role="alert"
                                className="text-xs text-destructive"
                              >
                                {
                                  (
                                    errors as Record<
                                      string,
                                      FieldError | undefined
                                    >
                                  ).url?.message
                                }
                              </p>
                            )}
                          </div>
                        )}
                      />
                    </div>
                  </>
                )}

                {currentType === "research" && (
                  <>
                    <Controller
                      control={control}
                      name="source"
                      render={({ field }) => (
                        <FormItemWrapper label="Source">
                          <ChipInput
                            value={field.value || ""}
                            onChange={field.onChange}
                            suggestions={RESEARCH_SOURCE_SUGGESTIONS}
                          />
                        </FormItemWrapper>
                      )}
                    />
                    <div className="space-y-2">
                      <Label htmlFor="url">URL</Label>
                      <Controller
                        control={control}
                        name="url"
                        render={({ field }) => (
                          <div className="space-y-1">
                            <Input
                              {...field}
                              id="url"
                              placeholder="https://..."
                              aria-invalid={
                                !!(
                                  errors as Record<
                                    string,
                                    FieldError | undefined
                                  >
                                ).url && !!field.value
                              }
                              aria-describedby={
                                (
                                  errors as Record<
                                    string,
                                    FieldError | undefined
                                  >
                                ).url && field.value
                                  ? "url-error"
                                  : undefined
                              }
                            />
                            {(errors as Record<string, FieldError | undefined>)
                              .url && field.value && (
                              <p
                                id="url-error"
                                role="alert"
                                className="text-xs text-destructive"
                              >
                                {
                                  (
                                    errors as Record<
                                      string,
                                      FieldError | undefined
                                    >
                                  ).url?.message
                                }
                              </p>
                            )}
                          </div>
                        )}
                      />
                    </div>
                  </>
                )}

                {currentType === "problem-solving" && (
                  <div className="space-y-4">
                    <Controller
                      control={control}
                      name="platform"
                      render={({ field }) => (
                        <FormItemWrapper label="Platform">
                          <ChipInput
                            value={field.value || ""}
                            onChange={field.onChange}
                            suggestions={PROBLEM_SOLVING_PLATFORM_SUGGESTIONS}
                          />
                        </FormItemWrapper>
                      )}
                    />
                    <Controller
                      control={control}
                      name="category"
                      render={({ field }) => (
                        <FormItemWrapper label="Category">
                          <ChipInput
                            value={field.value || ""}
                            onChange={field.onChange}
                            suggestions={PROBLEM_SOLVING_CATEGORY_SUGGESTIONS}
                          />
                        </FormItemWrapper>
                      )}
                    />
                    <div className="space-y-2">
                      <Label htmlFor="difficulty">Difficulty</Label>
                      <Controller
                        control={control}
                        name="difficulty"
                        render={({ field }) => (
                          <div className="space-y-1">
                            <Select
                              value={field.value}
                              onValueChange={field.onChange}
                            >
                              <SelectTrigger
                                id="difficulty"
                                aria-invalid={
                                  !!(
                                    errors as Record<
                                      string,
                                      FieldError | undefined
                                    >
                                  ).difficulty && !!field.value
                                }
                                aria-describedby={
                                  (
                                    errors as Record<
                                      string,
                                      FieldError | undefined
                                    >
                                  ).difficulty && field.value
                                    ? "difficulty-error"
                                    : undefined
                                }
                              >
                                <SelectValue placeholder="Select difficulty" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="easy">Easy</SelectItem>
                                <SelectItem value="medium">Medium</SelectItem>
                                <SelectItem value="hard">Hard</SelectItem>
                              </SelectContent>
                            </Select>
                            {(errors as Record<string, FieldError | undefined>)
                              .difficulty && field.value && (
                              <p
                                id="difficulty-error"
                                role="alert"
                                className="text-xs text-destructive"
                              >
                                {
                                  (
                                    errors as Record<
                                      string,
                                      FieldError | undefined
                                    >
                                  ).difficulty?.message
                                }
                              </p>
                            )}
                          </div>
                        )}
                      />
                    </div>
                  </div>
                )}

                {currentType === "architecture-design" && (
                  <>
                    <Controller
                      control={control}
                      name="domain"
                      render={({ field }) => (
                        <FormItemWrapper label="Domain">
                          <ChipInput
                            value={field.value || ""}
                            onChange={field.onChange}
                            suggestions={ARCHITECTURE_DOMAIN_SUGGESTIONS}
                          />
                        </FormItemWrapper>
                      )}
                    />
                    <div className="space-y-2">
                      <Label htmlFor="resourceUrl">Resource URL</Label>
                      <Controller
                        control={control}
                        name="resourceUrl"
                        render={({ field }) => (
                          <div className="space-y-1">
                            <Input
                              {...field}
                              id="resourceUrl"
                              placeholder="https://..."
                              aria-invalid={
                                !!(
                                  errors as Record<
                                    string,
                                    FieldError | undefined
                                  >
                                ).resourceUrl && !!field.value
                              }
                              aria-describedby={
                                (
                                  errors as Record<
                                    string,
                                    FieldError | undefined
                                  >
                                ).resourceUrl && field.value
                                  ? "resourceUrl-error"
                                  : undefined
                              }
                            />
                            {(errors as Record<string, FieldError | undefined>)
                              .resourceUrl && field.value && (
                              <p
                                id="resourceUrl-error"
                                role="alert"
                                className="text-xs text-destructive"
                              >
                                {
                                  (
                                    errors as Record<
                                      string,
                                      FieldError | undefined
                                    >
                                  ).resourceUrl?.message
                                }
                              </p>
                            )}
                          </div>
                        )}
                      />
                    </div>
                  </>
                )}

                {currentType === "podcast" && (
                  <>
                    <Controller
                      control={control}
                      name="platform"
                      render={({ field }) => (
                        <FormItemWrapper label="Platform">
                          <ChipInput
                            value={field.value || ""}
                            onChange={field.onChange}
                            suggestions={PODCAST_PLATFORM_SUGGESTIONS}
                          />
                        </FormItemWrapper>
                      )}
                    />
                    <TextField
                      control={control}
                      errors={errors as Record<string, FieldError | undefined>}
                      name="url"
                      label="URL"
                      placeholder="https://..."
                    />
                  </>
                )}

                {currentType === "article" && (
                  <>
                    <Controller
                      control={control}
                      name="source"
                      render={({ field }) => (
                        <FormItemWrapper label="Source">
                          <ChipInput
                            value={field.value || ""}
                            onChange={field.onChange}
                            suggestions={ARTICLE_SOURCE_SUGGESTIONS}
                          />
                        </FormItemWrapper>
                      )}
                    />
                    <TextField
                      control={control}
                      errors={errors as Record<string, FieldError | undefined>}
                      name="url"
                      label="URL"
                      placeholder="https://..."
                    />
                  </>
                )}

                {currentType === "mentoring" && (
                  <>
                    <TextField
                      control={control}
                      errors={errors as Record<string, FieldError | undefined>}
                      name="organiser"
                      label="Mentor"
                      placeholder="Mentor's name"
                    />
                    <Controller
                      control={control}
                      name="platform"
                      render={({ field }) => (
                        <FormItemWrapper label="Program">
                          <ChipInput
                            value={field.value || ""}
                            onChange={field.onChange}
                            suggestions={MENTORING_PLATFORM_SUGGESTIONS}
                          />
                        </FormItemWrapper>
                      )}
                    />
                  </>
                )}

                {currentType === "custom" && (
                  <div className="space-y-2">
                    <Label htmlFor="customTypeName">Type Name</Label>
                    <Controller
                      control={control}
                      name="customTypeName"
                      render={({ field }) => (
                        <div className="space-y-1">
                          <Input
                            {...field}
                            id="customTypeName"
                            placeholder="e.g. Newsletter"
                            aria-invalid={
                              !!(
                                errors as Record<string, FieldError | undefined>
                              ).customTypeName && !!field.value
                            }
                            aria-describedby={
                              (errors as Record<string, FieldError | undefined>)
                                .customTypeName && field.value
                                ? "customTypeName-error"
                                : undefined
                            }
                          />
                          {(errors as Record<string, FieldError | undefined>)
                            .customTypeName && field.value && (
                            <p
                              id="customTypeName-error"
                              role="alert"
                              className="text-xs text-destructive"
                            >
                              {
                                (
                                  errors as Record<
                                    string,
                                    FieldError | undefined
                                  >
                                ).customTypeName?.message
                              }
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <Label>Tags</Label>
                  <Controller
                    control={control}
                    name="tags"
                    render={({ field }) => (
                      <ChipInput
                        value={field.value?.join(", ") || ""}
                        onChange={(val) =>
                          field.onChange(
                            val ? val.split(",").map((s) => s.trim()) : [],
                          )
                        }
                        suggestions={TAG_SUGGESTIONS}
                      />
                    )}
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === "progress" && (
            <div className="mt-4 flex min-h-0 flex-col space-y-5">
              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Controller
                  control={control}
                  name="status"
                  render={({ field }) => (
                    <div className="space-y-1">
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger
                          id="status"
                          aria-invalid={!!errors.status && !!field.value}
                          aria-describedby={
                            errors.status && field.value
                              ? "status-error"
                              : undefined
                          }
                        >
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                        <SelectContent>
                          {(LEARNING_STATUS_OPTIONS[currentType] || []).map(
                            (status) => (
                              <SelectItem key={status} value={status}>
                                {status.replace("-", " ")}
                              </SelectItem>
                            ),
                          )}
                        </SelectContent>
                      </Select>
                      {errors.status && field.value && (
                        <p
                          id="status-error"
                          role="alert"
                          className="text-xs text-destructive"
                        >
                          {errors.status.message}
                        </p>
                      )}
                    </div>
                  )}
                />
              </div>

              {(
                [
                  "course",
                  "book",
                  "video",
                  "workshop",
                  "research",
                  "podcast",
                  "article",
                  "mentoring",
                ] as LearningItemType[]
              ).includes(currentType) && (
                <RatingField
                  control={control}
                  errors={errors as Record<string, FieldError | undefined>}
                />
              )}

              {["course", "book", "project"].includes(currentType) && (
                <div className="grid grid-cols-2 gap-4">
                  <LearningDateField
                    control={control}
                    errors={errors as Record<string, FieldError | undefined>}
                    name="startDate"
                    label="Start Date"
                  />
                  <LearningDateField
                    control={control}
                    errors={errors as Record<string, FieldError | undefined>}
                    name="completedDate"
                    label="Completed Date"
                  />
                </div>
              )}

              {currentType === "certification" && (
                <LearningDateField
                  control={control}
                  errors={errors as Record<string, FieldError | undefined>}
                  name="examDate"
                  label="Exam Date"
                />
              )}

              {currentType === "workshop" && (
                <LearningDateField
                  control={control}
                  errors={errors as Record<string, FieldError | undefined>}
                  name="eventDate"
                  label="Event Date"
                />
              )}

              {currentType === "certification" && (
                <div className="grid grid-cols-2 gap-4">
                  <NumberField
                    control={control}
                    errors={errors as Record<string, FieldError | undefined>}
                    name="score"
                    label="Score"
                    placeholder="e.g. 720"
                  />
                  <NumberField
                    control={control}
                    errors={errors as Record<string, FieldError | undefined>}
                    name="targetScore"
                    label="Target Score"
                    placeholder="e.g. 700"
                  />
                </div>
              )}
              {currentType === "certification" && (
                <NumberField
                  control={control}
                  errors={errors as Record<string, FieldError | undefined>}
                  name="studyHours"
                  label="Study Hours"
                  placeholder="e.g. 15"
                />
              )}

              {currentType === "video" && (
                <div className="grid grid-cols-2 gap-4">
                  <NumberField
                    control={control}
                    errors={errors as Record<string, FieldError | undefined>}
                    name="durationMins"
                    label="Duration (mins)"
                    placeholder="e.g. 45"
                  />
                  <NumberField
                    control={control}
                    errors={errors as Record<string, FieldError | undefined>}
                    name="watchedMins"
                    label="Watched (mins)"
                    placeholder="e.g. 20"
                  />
                </div>
              )}

              {currentType === "podcast" && (
                <div className="grid grid-cols-2 gap-4">
                  <NumberField
                    control={control}
                    errors={errors as Record<string, FieldError | undefined>}
                    name="durationMins"
                    label="Length (mins)"
                    placeholder="e.g. 60"
                  />
                  <NumberField
                    control={control}
                    errors={errors as Record<string, FieldError | undefined>}
                    name="watchedMins"
                    label="Listened (mins)"
                    placeholder="e.g. 25"
                  />
                </div>
              )}

              {currentType === "mentoring" && (
                <div className="grid grid-cols-2 gap-4">
                  <LearningDateField
                    control={control}
                    errors={errors as Record<string, FieldError | undefined>}
                    name="eventDate"
                    label="Next Session"
                  />
                  <NumberField
                    control={control}
                    errors={errors as Record<string, FieldError | undefined>}
                    name="totalSessions"
                    label="Sessions Held"
                    placeholder="e.g. 4"
                  />
                </div>
              )}

              {currentType === "skill-practice" && (
                <NumberField
                  control={control}
                  errors={errors as Record<string, FieldError | undefined>}
                  name="totalSessions"
                  label="Total Sessions"
                  placeholder="e.g. 12"
                />
              )}

              {currentType === "problem-solving" && (
                <NumberField
                  control={control}
                  errors={errors as Record<string, FieldError | undefined>}
                  name="timeSpentMins"
                  label="Time Spent (mins)"
                  placeholder="e.g. 30"
                />
              )}

              {currentType === "course" && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="totalHours">Total Hours</Label>
                    <Controller
                      control={control}
                      name="totalHours"
                      render={({ field }) => (
                        <div className="space-y-1">
                          <Input
                            id="totalHours"
                            type="number"
                            value={field.value ?? ""}
                            onChange={(e) =>
                              field.onChange(
                                e.target.value === ""
                                  ? undefined
                                  : Number(e.target.value),
                              )
                            }
                            placeholder="e.g. 20"
                            aria-invalid={
                              !!(
                                errors as Record<string, FieldError | undefined>
                              ).totalHours && !!field.value
                            }
                            aria-describedby={
                              (errors as Record<string, FieldError | undefined>)
                                .totalHours && !!field.value
                                ? "totalHours-error"
                                : undefined
                            }
                          />
                          {(errors as Record<string, FieldError | undefined>)
                            .totalHours && !!field.value && (
                            <p
                              id="totalHours-error"
                              role="alert"
                              className="text-xs text-destructive"
                            >
                              {
                                (
                                  errors as Record<
                                    string,
                                    FieldError | undefined
                                  >
                                ).totalHours?.message
                              }
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="completedHours">Completed Hours</Label>
                    <Controller
                      control={control}
                      name="completedHours"
                      render={({ field }) => (
                        <div className="space-y-1">
                          <Input
                            id="completedHours"
                            type="number"
                            value={field.value ?? ""}
                            onChange={(e) =>
                              field.onChange(
                                e.target.value === ""
                                  ? undefined
                                  : Number(e.target.value),
                              )
                            }
                            placeholder="e.g. 5"
                            aria-invalid={
                              !!(
                                errors as Record<string, FieldError | undefined>
                              ).completedHours && !!field.value
                            }
                            aria-describedby={
                              (errors as Record<string, FieldError | undefined>)
                                .completedHours && !!field.value
                                ? "completedHours-error"
                                : undefined
                            }
                          />
                          {(errors as Record<string, FieldError | undefined>)
                            .completedHours && !!field.value && (
                            <p
                              id="completedHours-error"
                              role="alert"
                              className="text-xs text-destructive"
                            >
                              {
                                (
                                  errors as Record<
                                    string,
                                    FieldError | undefined
                                  >
                                ).completedHours?.message
                              }
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </div>
                </div>
              )}

              {currentType === "book" && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="totalPages">Total Pages</Label>
                    <Controller
                      control={control}
                      name="totalPages"
                      render={({ field }) => (
                        <div className="space-y-1">
                          <Input
                            id="totalPages"
                            type="number"
                            value={field.value ?? ""}
                            onChange={(e) =>
                              field.onChange(
                                e.target.value === ""
                                  ? undefined
                                  : Number(e.target.value),
                              )
                            }
                            placeholder="e.g. 300"
                            aria-invalid={
                              !!(
                                errors as Record<string, FieldError | undefined>
                              ).totalPages && !!field.value
                            }
                            aria-describedby={
                              (errors as Record<string, FieldError | undefined>)
                                .totalPages && !!field.value
                                ? "totalPages-error"
                                : undefined
                            }
                          />
                          {(errors as Record<string, FieldError | undefined>)
                            .totalPages && !!field.value && (
                            <p
                              id="totalPages-error"
                              role="alert"
                              className="text-xs text-destructive"
                            >
                              {
                                (
                                  errors as Record<
                                    string,
                                    FieldError | undefined
                                  >
                                ).totalPages?.message
                              }
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="currentPage">Current Page</Label>
                    <Controller
                      control={control}
                      name="currentPage"
                      render={({ field }) => (
                        <div className="space-y-1">
                          <Input
                            id="currentPage"
                            type="number"
                            value={field.value ?? ""}
                            onChange={(e) =>
                              field.onChange(
                                e.target.value === ""
                                  ? undefined
                                  : Number(e.target.value),
                              )
                            }
                            placeholder="e.g. 120"
                            aria-invalid={
                              !!(
                                errors as Record<string, FieldError | undefined>
                              ).currentPage && !!field.value
                            }
                            aria-describedby={
                              (errors as Record<string, FieldError | undefined>)
                                .currentPage && !!field.value
                                ? "currentPage-error"
                                : undefined
                            }
                          />
                          {(errors as Record<string, FieldError | undefined>)
                            .currentPage && !!field.value && (
                            <p
                              id="currentPage-error"
                              role="alert"
                              className="text-xs text-destructive"
                            >
                              {
                                (
                                  errors as Record<
                                    string,
                                    FieldError | undefined
                                  >
                                ).currentPage?.message
                              }
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </div>
                </div>
              )}

              {currentType === "drill" && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="totalReps">Total Reps</Label>
                    <Controller
                      control={control}
                      name="totalReps"
                      render={({ field }) => (
                        <div className="space-y-1">
                          <Input
                            id="totalReps"
                            type="number"
                            value={field.value ?? ""}
                            onChange={(e) =>
                              field.onChange(
                                e.target.value === ""
                                  ? undefined
                                  : Number(e.target.value),
                              )
                            }
                            placeholder="e.g. 50"
                            aria-invalid={
                              !!(
                                errors as Record<string, FieldError | undefined>
                              ).totalReps && !!field.value
                            }
                            aria-describedby={
                              (errors as Record<string, FieldError | undefined>)
                                .totalReps && !!field.value
                                ? "totalReps-error"
                                : undefined
                            }
                          />
                          {(errors as Record<string, FieldError | undefined>)
                            .totalReps && !!field.value && (
                            <p
                              id="totalReps-error"
                              role="alert"
                              className="text-xs text-destructive"
                            >
                              {
                                (
                                  errors as Record<
                                    string,
                                    FieldError | undefined
                                  >
                                ).totalReps?.message
                              }
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="completedReps">Completed Reps</Label>
                    <Controller
                      control={control}
                      name="completedReps"
                      render={({ field }) => (
                        <div className="space-y-1">
                          <Input
                            id="completedReps"
                            type="number"
                            value={field.value ?? ""}
                            onChange={(e) =>
                              field.onChange(
                                e.target.value === ""
                                  ? undefined
                                  : Number(e.target.value),
                              )
                            }
                            placeholder="e.g. 20"
                            aria-invalid={
                              !!(
                                errors as Record<string, FieldError | undefined>
                              ).completedReps && !!field.value
                            }
                            aria-describedby={
                              (errors as Record<string, FieldError | undefined>)
                                .completedReps && !!field.value
                                ? "completedReps-error"
                                : undefined
                            }
                          />
                          {(errors as Record<string, FieldError | undefined>)
                            .completedReps && !!field.value && (
                            <p
                              id="completedReps-error"
                              role="alert"
                              className="text-xs text-destructive"
                            >
                              {
                                (
                                  errors as Record<
                                    string,
                                    FieldError | undefined
                                  >
                                ).completedReps?.message
                              }
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Controller
                  control={control}
                  name="notes"
                  render={({ field }) => (
                    <div className="space-y-1">
                      <Textarea
                        {...field}
                        id="notes"
                        placeholder="Additional notes..."
                        rows={10}
                        aria-invalid={!!errors.notes && !!field.value}
                        aria-describedby={
                          errors.notes && field.value
                            ? "notes-error"
                            : undefined
                        }
                      />
                      {errors.notes && field.value && (
                        <p
                          id="notes-error"
                          role="alert"
                          className="text-xs text-destructive"
                        >
                          {errors.notes.message}
                        </p>
                      )}
                    </div>
                  )}
                />
              </div>
            </div>
          )}
        </form>

        <ResponsiveDialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={() => onOpenChange?.(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="learning-dialog-form"
            className="flex-1"
            disabled={!isValid || isSubmitting}
            data-cy="learning-save-button"
          >
            Save
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

function FormItemWrapper({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

export function LearningDialog(props: LearningDialogProps) {
  return <LearningDialogInner key={props.item?.id ?? "new"} {...props} />;
}
