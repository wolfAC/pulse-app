"use client";
import { FormCard, FormColumns } from "@/components/ui/form-card";
import { Button } from "@/components/ui/button";
import { ChipInput } from "@/components/ui/ChipInput";
import { TagInput } from "@/components/ui/tag-input";
import { DateFilter } from "@/components/ui/date-filter";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NavTabs } from "@/components/ui/nav-tabs";
import { useIsMobile } from "@/hooks/use-mobile";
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
import { OptionPicker, type PickerOption } from "@/components/ui/option-picker";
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

// Category picker: every type, listed under a heading.
const CATEGORY_GROUPS = ["Learn", "Practice", "Media", "Other"] as const;
const CATEGORY_GROUP_OF: Record<LearningItemType, (typeof CATEGORY_GROUPS)[number]> = {
  course: "Learn",
  book: "Learn",
  certification: "Learn",
  workshop: "Learn",
  research: "Learn",
  "skill-practice": "Practice",
  drill: "Practice",
  project: "Practice",
  "problem-solving": "Practice",
  "architecture-design": "Practice",
  mentoring: "Practice",
  video: "Media",
  podcast: "Media",
  article: "Media",
  custom: "Other",
};
const CATEGORY_OPTIONS: PickerOption<LearningItemType>[] = (
  Object.keys(TYPE_CONFIG) as LearningItemType[]
).map((type) => ({
  value: type,
  label: TYPE_CONFIG[type].label,
  icon: TYPE_CONFIG[type].icon,
  group: CATEGORY_GROUP_OF[type],
}));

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
          <div className="space-y-1.5">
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
          <div className="space-y-1.5">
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
          <div className="space-y-1.5">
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
          <div className="space-y-1.5">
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
  const isNarrow = useIsMobile();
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
      onOpenChange?.(false);
    } catch {
      // Error already toasted by the save handler; keep dialog open
    }
  };

  const tabs = [
    { value: "details" as const, label: "Details" },
    { value: "progress" as const, label: "Progress & Notes" },
  ] satisfies { value: "details" | "progress"; label: React.ReactNode }[];

  // Wide screens put the tabs at the end of the page title; phones keep them above the form.
  const tabsNav = (
    <NavTabs
      value={activeTab}
      onValueChange={(v) => setActiveTab(v as "details" | "progress")}
      tabs={tabs}
      fullWidthOnMobile
    />
  );

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} asPage integrated>
      <ResponsiveDialogContent
        className="max-w-lg flex flex-col h-[90vh] p-0 gap-0"
        showCloseButton={true}
      >
        <ResponsiveDialogHeader
          className="px-6 pt-6 pb-4 shrink-0 border-b max-md:**:data-[slot=dialog-description]:truncate"
          actions={!isNarrow ? tabsNav : undefined}
        >
          <DialogTitle>
            {item ? "Edit Learning Item" : "Create Learning Item"}
          </DialogTitle>
          <DialogDescription>
            {item
              ? "Update details, status and notes."
              : "Track a new course, book or skill."}
          </DialogDescription>
        </ResponsiveDialogHeader>
        {/* On phones the tab switch is pinned above the form: only the cards below it scroll. */}
        {isNarrow && <div className="shrink-0 px-4 pt-4 pb-4">{tabsNav}</div>}
        <form
          id="learning-dialog-form"
          onSubmit={handleSubmit(onSubmit)}
          className="flex-1 overflow-y-auto px-4 md:px-6 pb-4 pt-0 space-y-5"
        >

          {activeTab === "details" && (
            <FormColumns className="mt-4 max-md:mt-0">
              <FormCard title="Item">
                <div className="space-y-2">
                  <Label>Context</Label>
                  <ContextPicker
                    value={learningContext}
                    onChange={setLearningContext}
                    lockedTo={!item && activeContext !== "all" ? activeContext : undefined}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="title">
                    Title
                    <span className="text-destructive" aria-hidden="true">*</span>
                    <span className="sr-only">(required)</span>
                  </Label>
                  <Controller
                    control={control}
                    name="title"
                    render={({ field }) => (
                      <div className="space-y-1.5">
                        <Input
                          {...field}
                          id="title"
                          placeholder="Advanced React Patterns"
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
                  <Label htmlFor="learning-category">Category</Label>
                  <OptionPicker
                    id="learning-category"
                    dataCy="learning-category-trigger"
                    value={currentType}
                    options={CATEGORY_OPTIONS}
                    groups={CATEGORY_GROUPS}
                    title="Category"
                    description="Choose what kind of learning this is."
                    searchPlaceholder="Search categories…"
                    onChange={(type) => {
                      setValue("type", type, { shouldValidate: true });
                      setValue(
                        "status",
                        LEARNING_DEFAULT_STATUS[type] as LearningItemInput["status"],
                        { shouldValidate: true },
                      );
                    }}
                  />
                </div>

              </FormCard>
              <FormCard title="Details">
                {/* Dynamic Fields based on type */}
                <div className="space-y-5">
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
                            <div className="space-y-1.5">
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
                          <div className="space-y-1.5">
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
                            <div className="space-y-1.5">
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
                    <div className="space-y-5">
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
                            <div className="space-y-1.5">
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
                            <div className="space-y-1.5">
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
                    <div className="space-y-5">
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
                            <div className="space-y-1.5">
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
                            <div className="space-y-1.5">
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
                          <div className="space-y-1.5">
                            <Input
                              {...field}
                              id="customTypeName"
                              placeholder="Newsletter"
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
                        <TagInput
                          dataCy="learning-tags-input"
                          value={field.value ?? []}
                          onChange={field.onChange}
                          suggestions={TAG_SUGGESTIONS}
                        />
                      )}
                    />
                  </div>
                </div>
              </FormCard>
            </FormColumns>
          )}

          {activeTab === "progress" && (
            <FormColumns className="mt-4 max-md:mt-0">
              <FormCard title="Progress">
                <div className="space-y-2">
                  <Label htmlFor="status">Status</Label>
                  <Controller
                    control={control}
                    name="status"
                    render={({ field }) => (
                      <div className="space-y-1.5">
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
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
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
                  <div className="grid grid-cols-2 gap-5">
                    <NumberField
                      control={control}
                      errors={errors as Record<string, FieldError | undefined>}
                      name="score"
                      label="Score"
                      placeholder="720"
                    />
                    <NumberField
                      control={control}
                      errors={errors as Record<string, FieldError | undefined>}
                      name="targetScore"
                      label="Target Score"
                      placeholder="700"
                    />
                  </div>
                )}
                {currentType === "certification" && (
                  <NumberField
                    control={control}
                    errors={errors as Record<string, FieldError | undefined>}
                    name="studyHours"
                    label="Study Hours"
                    placeholder="15"
                  />
                )}

                {currentType === "video" && (
                  <div className="grid grid-cols-2 gap-5">
                    <NumberField
                      control={control}
                      errors={errors as Record<string, FieldError | undefined>}
                      name="durationMins"
                      label="Duration (mins)"
                      placeholder="45"
                    />
                    <NumberField
                      control={control}
                      errors={errors as Record<string, FieldError | undefined>}
                      name="watchedMins"
                      label="Watched (mins)"
                      placeholder="20"
                    />
                  </div>
                )}

                {currentType === "podcast" && (
                  <div className="grid grid-cols-2 gap-5">
                    <NumberField
                      control={control}
                      errors={errors as Record<string, FieldError | undefined>}
                      name="durationMins"
                      label="Length (mins)"
                      placeholder="60"
                    />
                    <NumberField
                      control={control}
                      errors={errors as Record<string, FieldError | undefined>}
                      name="watchedMins"
                      label="Listened (mins)"
                      placeholder="25"
                    />
                  </div>
                )}

                {currentType === "mentoring" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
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
                      placeholder="4"
                    />
                  </div>
                )}

                {currentType === "skill-practice" && (
                  <NumberField
                    control={control}
                    errors={errors as Record<string, FieldError | undefined>}
                    name="totalSessions"
                    label="Total Sessions"
                    placeholder="12"
                  />
                )}

                {currentType === "problem-solving" && (
                  <NumberField
                    control={control}
                    errors={errors as Record<string, FieldError | undefined>}
                    name="timeSpentMins"
                    label="Time Spent (mins)"
                    placeholder="30"
                  />
                )}

                {currentType === "course" && (
                  <div className="grid grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <Label htmlFor="totalHours">Total Hours</Label>
                      <Controller
                        control={control}
                        name="totalHours"
                        render={({ field }) => (
                          <div className="space-y-1.5">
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
                              placeholder="20"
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
                          <div className="space-y-1.5">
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
                              placeholder="5"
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
                  <div className="grid grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <Label htmlFor="totalPages">Total Pages</Label>
                      <Controller
                        control={control}
                        name="totalPages"
                        render={({ field }) => (
                          <div className="space-y-1.5">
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
                              placeholder="300"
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
                          <div className="space-y-1.5">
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
                              placeholder="120"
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
                  <div className="grid grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <Label htmlFor="totalReps">Total Reps</Label>
                      <Controller
                        control={control}
                        name="totalReps"
                        render={({ field }) => (
                          <div className="space-y-1.5">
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
                              placeholder="50"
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
                          <div className="space-y-1.5">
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
                              placeholder="20"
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

              </FormCard>
              <FormCard className="lg:flex lg:flex-col lg:space-y-0 lg:gap-4">
                <div className="space-y-2 lg:flex lg:flex-1 lg:flex-col">
                  <Label htmlFor="notes">Notes</Label>
                  <Controller
                    control={control}
                    name="notes"
                    render={({ field }) => (
                      <div className="space-y-1.5 lg:flex lg:flex-1 lg:flex-col">
                        <Textarea
                          {...field}
                          id="notes"
                          placeholder="Additional notes..."
                          rows={10}
                          className="lg:field-sizing-fixed lg:flex-1 lg:resize-none"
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
              </FormCard>
            </FormColumns>
          )}
        </form>

        <ResponsiveDialogFooter className="px-4 py-4 shrink-0 border-t flex flex-col gap-2 sm:flex-col sm:gap-2 md:flex-row md:items-center md:justify-between md:px-6">
          {!isValid && (
            <p className="hidden text-xs text-muted-foreground md:block" data-cy="learning-save-hint">
              Add a title to save.
            </p>
          )}
          <Button
            type="submit"
            form="learning-dialog-form"
            className="w-full md:ml-auto md:w-auto md:min-w-44"
            disabled={!isValid || isSubmitting}
            data-cy="learning-save-button"
          >
            {item ? "Save changes" : "Create item"}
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
