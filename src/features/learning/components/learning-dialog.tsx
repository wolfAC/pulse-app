"use client";

import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ContextPicker } from "@/components/ui/context-picker";
import { DateFilter } from "@/components/ui/date-filter";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { BigInput, FormCard } from "@/components/ui/form-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogFooter, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TagInput } from "@/components/ui/tag-input";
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
import type { LearningItem, LearningItemType } from "@/features/learning/types";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { learningItemSchema, type LearningItemInput } from "@/lib/validation/schemas/learning.schema";
import { cn } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm, type Control, type Resolver, type SubmitHandler } from "react-hook-form";
import { statusLabel, TYPE_KEYS, TYPES } from "./learning-types";

// ---------------------------------------------------------------------------
// The fields of each type: a row apiece, drawn by one component.
// ---------------------------------------------------------------------------

/** Every field any type has, side by side. The schema keeps the ones of the chosen type. */
type LearningForm = Required<Pick<LearningItem, "type" | "title" | "status" | "tags">> &
  Pick<LearningItem, "notes" | "platform" | "url" | "resourceUrl" | "author" | "provider" | "organiser" | "source" | "domain" | "category" | "currentLevel" | "practiceFrequency" | "customTypeName" | "difficulty" | "totalHours" | "completedHours" | "totalPages" | "currentPage" | "totalReps" | "completedReps" | "durationMins" | "watchedMins" | "studyHours" | "score" | "targetScore" | "totalSessions" | "timeSpentMins" | "rating" | "startDate" | "completedDate" | "examDate" | "eventDate">;

type FieldName = Exclude<keyof LearningForm, "type" | "title" | "tags">;

type FieldDef = { name: FieldName; label: string; placeholder?: string } & (
  | { kind: "text" | "number" | "date" | "long" }
  | { kind: "suggest"; suggestions: readonly string[] }
  | { kind: "select"; options: { value: string; label: string }[]; numeric?: boolean }
);

const text = (name: FieldName, label: string, placeholder = "None"): FieldDef => ({ kind: "text", name, label, placeholder });
const number = (name: FieldName, label: string, placeholder: string): FieldDef => ({ kind: "number", name, label, placeholder });
const date = (name: FieldName, label: string): FieldDef => ({ kind: "date", name, label });
const suggest = (name: FieldName, label: string, suggestions: readonly string[]): FieldDef => ({ kind: "suggest", name, label, suggestions, placeholder: "None" });

const link = text("url", "Link");
const rating: FieldDef = {
  kind: "select", name: "rating", label: "Rating", placeholder: "Rate 1 to 5", numeric: true,
  options: [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n} ${n === 1 ? "star" : "stars"}` })),
};
const difficulty: FieldDef = {
  kind: "select", name: "difficulty", label: "Difficulty",
  options: ["easy", "medium", "hard"].map((value) => ({ value, label: statusLabel(value) })),
};
const started = [date("startDate", "Started"), date("completedDate", "Finished")];

/** `about` stands above the status, `after` below it. */
const FIELDS: Record<LearningItemType, { about: FieldDef[]; after: FieldDef[] }> = {
  course: {
    about: [suggest("platform", "Where", COURSE_PLATFORM_SUGGESTIONS), number("completedHours", "Hours done", "5"), number("totalHours", "Hours in all", "20"), link],
    after: [rating, ...started],
  },
  book: {
    about: [text("author", "Author", "Author name"), number("currentPage", "Current page", "120"), number("totalPages", "Pages", "300")],
    after: [rating, ...started],
  },
  certification: {
    about: [suggest("provider", "Provider", CERTIFICATION_PROVIDER_SUGGESTIONS)],
    after: [date("examDate", "Exam date"), number("score", "Score", "720"), number("targetScore", "Target score", "700"), number("studyHours", "Study hours", "15")],
  },
  video: {
    about: [suggest("platform", "Where", VIDEO_PLATFORM_SUGGESTIONS), number("watchedMins", "Watched, mins", "20"), number("durationMins", "Length, mins", "45"), link],
    after: [rating],
  },
  workshop: { about: [suggest("organiser", "Organiser", WORKSHOP_ORGANISER_SUGGESTIONS)], after: [rating, date("eventDate", "Date")] },
  "skill-practice": {
    about: [
      suggest("platform", "Where", SKILL_PRACTICE_PLATFORM_SUGGESTIONS),
      suggest("currentLevel", "Level", SKILL_PRACTICE_LEVEL_SUGGESTIONS),
      suggest("practiceFrequency", "How often", SKILL_PRACTICE_FREQUENCY_SUGGESTIONS),
      number("totalSessions", "Sessions", "12"),
    ],
    after: [],
  },
  drill: { about: [suggest("platform", "Where", DRILL_PLATFORM_SUGGESTIONS), number("completedReps", "Reps done", "20"), number("totalReps", "Reps in all", "50")], after: [] },
  project: { about: [suggest("domain", "Domain", PROJECT_DOMAIN_SUGGESTIONS), link], after: started },
  research: { about: [suggest("source", "Source", RESEARCH_SOURCE_SUGGESTIONS), link], after: [rating] },
  "problem-solving": {
    about: [suggest("platform", "Where", PROBLEM_SOLVING_PLATFORM_SUGGESTIONS), suggest("category", "Category", PROBLEM_SOLVING_CATEGORY_SUGGESTIONS), difficulty],
    after: [number("timeSpentMins", "Time spent, mins", "30")],
  },
  "architecture-design": { about: [suggest("domain", "Domain", ARCHITECTURE_DOMAIN_SUGGESTIONS), text("resourceUrl", "Resource link")], after: [] },
  podcast: {
    about: [suggest("platform", "Where", PODCAST_PLATFORM_SUGGESTIONS), link, number("watchedMins", "Listened, mins", "25"), number("durationMins", "Length, mins", "60")],
    after: [rating],
  },
  article: { about: [suggest("source", "Source", ARTICLE_SOURCE_SUGGESTIONS), link], after: [rating] },
  mentoring: {
    about: [text("organiser", "Mentor", "Mentor's name"), suggest("platform", "Program", MENTORING_PLATFORM_SUGGESTIONS)],
    after: [rating, date("eventDate", "Next session"), number("totalSessions", "Sessions held", "4")],
  },
  custom: { about: [text("customTypeName", "Type name", "Newsletter")], after: [] },
};

function LearningField({ control, def }: { control: Control<LearningForm>; def: FieldDef }) {
  const [showing, setShowing] = useState(false);
  const { name, label, placeholder } = def;
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const invalid = !!fieldState.error && !!field.value;
        const aria = { "aria-invalid": invalid, "aria-describedby": invalid ? `${name}-error` : undefined };
        const value = field.value ?? "";
        return (
          <>
            <div>
              <Label htmlFor={name}>{label}</Label>
              {def.kind === "select" ? (
                <Select value={String(value)} onValueChange={(v) => field.onChange(def.numeric ? (v ? Number(v) : undefined) : v)}>
                  <SelectTrigger id={name} {...aria}>
                    <SelectValue placeholder={placeholder ?? "None"} />
                  </SelectTrigger>
                  <SelectContent>
                    {def.options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              ) : def.kind === "date" ? (
                <DateFilter
                  id={name}
                  variant="full"
                  value={value ? new Date(value as number).toISOString().split("T")[0] : ""}
                  onChange={(v) => field.onChange(v ? new Date(v).getTime() : undefined)}
                  ariaInvalid={invalid}
                  ariaDescribedby={aria["aria-describedby"]}
                />
              ) : def.kind === "long" ? (
                <Textarea id={name} value={value} onChange={field.onChange} onBlur={field.onBlur} placeholder={placeholder} rows={3} {...aria} />
              ) : (
                <div className="flex items-center gap-2">
                  <Input
                    id={name}
                    type={def.kind === "number" ? "number" : "text"}
                    value={value}
                    onChange={(e) => field.onChange(def.kind !== "number" ? e.target.value : e.target.value === "" ? undefined : Number(e.target.value))}
                    onBlur={field.onBlur}
                    placeholder={placeholder}
                    className="min-w-0 flex-1"
                    autoComplete="off"
                    {...aria}
                  />
                  {def.kind === "suggest" && (
                    <button type="button" onClick={() => setShowing(!showing)} aria-expanded={showing} aria-label={`Suggestions for ${label.toLowerCase()}`} data-cy={`learning-suggest-${name}`} className="-mr-2 grid size-9 shrink-0 cursor-pointer place-items-center text-muted-foreground">
                      <ChevronDown aria-hidden="true" className={cn("size-4 transition-transform", showing && "rotate-180")} />
                    </button>
                  )}
                </div>
              )}
            </div>
            {def.kind === "suggest" && showing && (
              <div data-slot="plain" className="flex flex-wrap gap-2 border-b border-border py-3">
                {def.suggestions.map((s) => (
                  <Button key={s} type="button" size="sm" variant={s === value ? "default" : "outline"} onClick={() => { field.onChange(s); setShowing(false); }}>
                    {s}
                  </Button>
                ))}
              </div>
            )}
            {invalid && <p id={`${name}-error`} role="alert" className="py-2 text-[0.9375rem] text-destructive">{fieldState.error?.message}</p>}
          </>
        );
      }}
    />
  );
}

/** What kind of thing it is: a strip of every type, the picked one leaning like the cut. */
function TypeStrip({ value, onChange }: { value: LearningItemType; onChange: (type: LearningItemType) => void }) {
  const strip = useRef<HTMLDivElement>(null);
  // An item being edited may be far along the strip: bring its type into sight.
  useEffect(() => {
    const el = strip.current;
    const picked = el?.querySelector<HTMLElement>("[aria-checked=true]");
    if (el && picked && picked.offsetLeft + picked.offsetWidth > el.clientWidth) el.scrollLeft = picked.offsetLeft - 20;
  }, []);
  return (
    <div ref={strip} role="radiogroup" aria-label="Type" data-swipe-lock data-cy="learning-category" className="no-scrollbar relative -mx-5 mb-4 flex shrink-0 gap-1 overflow-x-auto px-5">
      {TYPE_KEYS.map((type) => (
        <button
          key={type}
          type="button"
          role="radio"
          aria-checked={type === value}
          data-cy={`learning-category-${type}`}
          onClick={() => onChange(type)}
          className={cn(
            "h-11 shrink-0 cursor-pointer px-4 text-[0.9375rem] font-semibold outline-none focus-visible:underline",
            type === value ? "slant bg-foreground pr-6 text-background" : "bg-tint",
          )}
        >
          {TYPES[type].label}
        </button>
      ))}
    </div>
  );
}

interface LearningDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item?: LearningItem;
  onSave: (data: LearningItemInput) => Promise<void>;
  onDelete?: (item: LearningItem) => void;
}

function LearningDialogInner({ open, onOpenChange, item, onSave, onDelete }: LearningDialogProps) {
  const activeContext = usePrefs((p) => p.activeContext).data ?? "all";
  const defaultContext = (item?.context ?? (activeContext === "all" ? "personal" : activeContext)) as "work" | "personal";
  const [learningContext, setLearningContext] = useState<"work" | "personal">(defaultContext);

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { isValid, isSubmitting, errors },
  } = useForm<LearningForm>({
    resolver: zodResolver(learningItemSchema) as unknown as Resolver<LearningForm>,
    defaultValues: {
      type: item?.type || "course",
      title: item?.title || "",
      status: item?.status || LEARNING_DEFAULT_STATUS[item?.type || "course"],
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
      currentLevel: item?.currentLevel || "",
      practiceFrequency: item?.practiceFrequency || "",
      category: item?.category || "",
      resourceUrl: item?.resourceUrl || "",
      difficulty: item?.difficulty || "medium",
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
    },
    mode: "onChange",
  });

  const currentType = watch("type");
  const title = watch("title");

  const onSubmit: SubmitHandler<LearningForm> = async (data) => {
    try {
      await onSave({ ...data, context: learningContext } as unknown as LearningItemInput);
      onOpenChange?.(false);
    } catch {
      // Error already toasted by the save handler; keep dialog open
    }
  };

  const changeType = (type: LearningItemType) => {
    if (type === currentType) return;
    setValue("type", type, { shouldValidate: true });
    setValue("status", LEARNING_DEFAULT_STATUS[type], { shouldValidate: true });
  };

  const rows = (defs: FieldDef[]) => defs.map((def) => <LearningField key={`${currentType}-${def.name}`} control={control} def={def} />);
  const status = (LEARNING_STATUS_OPTIONS[currentType] ?? []).map((value) => ({ value, label: statusLabel(value) }));

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} asPage>
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <DialogTitle>What are you learning?</DialogTitle>
          <DialogDescription>{item ? "Update details, status and notes." : "Track a new course, book or skill."}</DialogDescription>
        </ResponsiveDialogHeader>
        <form id="learning-dialog-form" onSubmit={handleSubmit(onSubmit)} className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
          <TypeStrip value={currentType} onChange={changeType} />
          <Controller
            control={control}
            name="title"
            render={({ field }) => (
              <BigInput
                {...field}
                id="title"
                aria-label="Title"
                data-cy="learning-title-input"
                placeholder="Spanish A1"
                maxLength={100}
                autoComplete="off"
                aria-invalid={!!errors.title && !!field.value}
                aria-describedby={errors.title && field.value ? "title-error" : undefined}
              />
            )}
          />
          {errors.title && title && <p id="title-error" role="alert" className="pb-2 text-destructive">{errors.title.message}</p>}
          <FormCard title="About">
            {rows(FIELDS[currentType].about)}
            <LearningField control={control} def={{ kind: "select", name: "status", label: "Status", options: status }} />
            {rows(FIELDS[currentType].after)}
            <div data-slot="plain" className="flex flex-col gap-2 border-b border-border py-3">
              <Label className="text-base font-medium text-muted-foreground">Tags</Label>
              <Controller
                control={control}
                name="tags"
                render={({ field }) => <TagInput dataCy="learning-tags-input" value={field.value ?? []} onChange={field.onChange} suggestions={TAG_SUGGESTIONS} />}
              />
            </div>
            <div>
              <Label>For</Label>
              <ContextPicker value={learningContext} onChange={setLearningContext} lockedTo={!item && activeContext !== "all" ? activeContext : undefined} />
            </div>
            <LearningField control={control} def={{ kind: "long", name: "notes", label: "Notes", placeholder: "Anything to remember" }} />
          </FormCard>
        </form>
        <ResponsiveDialogFooter>
          {!isValid && (
            <p className="text-[0.9375rem] text-muted-foreground" data-cy="learning-save-hint">
              {currentType === "book" ? "Add a title and an author to save." : currentType === "custom" ? "Add a title and a type name to save." : "Add a title to save."}
            </p>
          )}
          <Button size="lg" icon={<Check aria-hidden="true" />} type="submit" form="learning-dialog-form" disabled={!isValid || isSubmitting} data-cy="learning-save-button">
            Save item
          </Button>
          {item && onDelete && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" data-cy="learning-delete-trigger">Delete item</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{`Delete ${item.title}?`}</AlertDialogTitle>
                  <AlertDialogDescription>Its progress and notes go with it. This cannot be undone.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep it</AlertDialogCancel>
                  <AlertDialogAction tone="danger" onClick={() => onDelete(item)} data-cy="learning-confirm-delete">Delete</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

export function LearningDialog(props: LearningDialogProps) {
  return <LearningDialogInner key={props.item?.id ?? "new"} {...props} />;
}
