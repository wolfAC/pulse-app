"use client";
import { Button } from "@/components/ui/button";
import { ChipInput } from "@/components/ui/ChipInput";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NavTabs } from "@/components/ui/nav-tabs";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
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
  CERTIFICATION_PROVIDER_SUGGESTIONS,
  COURSE_PLATFORM_SUGGESTIONS,
  DRILL_PLATFORM_SUGGESTIONS,
  LEARNING_DEFAULT_STATUS,
  LEARNING_STATUS_OPTIONS,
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
  Network,
  Play,
  Repeat,
  Tag,
  Users,
  type LucideIcon,
} from "lucide-react";
import * as React from "react";
import { useState } from "react";
import {
  Controller,
  FieldError,
  SubmitHandler,
  useForm,
} from "react-hook-form";
import { useSelector } from "react-redux";
import { RootState } from "@/store";
import { ContextPicker } from "@/components/ui/context-picker";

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
  custom: { label: "Custom", icon: Tag },
};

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
  const [showAllTypes, setShowAllTypes] = useState(false);
  const activeContext = useSelector((state: RootState) => state.app.activeContext);
  const defaultContext = (item?.context ?? (activeContext === "all" ? "personal" : activeContext)) as "work" | "personal";
  const [learningContext, setLearningContext] = useState<"work" | "personal">(defaultContext);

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
      status: (item?.status || LEARNING_DEFAULT_STATUS[item?.type || "course"]) as unknown as LearningItemInput["status"],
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
        <DialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b">
          <DialogTitle>
            {item ? "Edit Learning Item" : "Create Learning Item"}
          </DialogTitle>
          <DialogDescription>
            {item
              ? "Update details, status and notes for this resource."
              : "Track a new course, book, certification or skill."}
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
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
                <ContextPicker value={learningContext} onChange={setLearningContext} />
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
                      />
                      {errors.title && (
                        <p className="text-xs text-destructive">
                          {errors.title.message}
                        </p>
                      )}
                    </div>
                  )}
                />
              </div>

              <div className="space-y-2">
                <Label>Category</Label>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(TYPE_CONFIG) as LearningItemType[])
                    .slice(0, showAllTypes ? undefined : 6)
                    .map((type) => {
                      const Icon = TYPE_CONFIG[type].icon;
                      const isActive = currentType === type;
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => {
                            setValue("type", type, { shouldValidate: true });
                            setValue("status", LEARNING_DEFAULT_STATUS[type] as LearningItemInput["status"], { shouldValidate: true });
                          }}
                          className={cn(
                            "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors",
                            isActive
                              ? "border-primary bg-primary/5 text-primary"
                              : "border-border text-muted-foreground hover:border-primary/40 hover:bg-muted/30",
                          )}
                        >
                          <div className={cn(
                            "flex size-6 shrink-0 items-center justify-center rounded-md",
                            isActive ? "bg-primary/10" : "bg-muted",
                          )}>
                            <Icon className="size-3.5" />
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
                  {showAllTypes ? "Show less" : `View more (${Object.keys(TYPE_CONFIG).length - 6} more)`}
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
                            />
                            {(errors as Record<string, FieldError | undefined>)
                              .url && (
                              <p className="text-xs text-destructive">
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
                          />
                          {(errors as Record<string, FieldError | undefined>)
                            .author && (
                            <p className="text-xs text-destructive">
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
                            />
                            {(errors as Record<string, FieldError | undefined>)
                              .url && (
                              <p className="text-xs text-destructive">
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
                            />
                            {(errors as Record<string, FieldError | undefined>)
                              .url && (
                              <p className="text-xs text-destructive">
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
                            />
                            {(errors as Record<string, FieldError | undefined>)
                              .url && (
                              <p className="text-xs text-destructive">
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
                            />
                            {(errors as Record<string, FieldError | undefined>)
                              .resourceUrl && (
                              <p className="text-xs text-destructive">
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
                            placeholder="e.g. Podcast"
                          />
                          {(errors as Record<string, FieldError | undefined>)
                            .customTypeName && (
                            <p className="text-xs text-destructive">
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
                        <SelectTrigger id="status">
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
                      {errors.status && (
                        <p className="text-xs text-destructive">
                          {errors.status.message}
                        </p>
                      )}
                    </div>
                  )}
                />
              </div>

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
                      />
                      {errors.notes && (
                        <p className="text-xs text-destructive">
                          {errors.notes.message}
                        </p>
                      )}
                    </div>
                  )}
                />
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => onOpenChange?.(false)}
          >
            Cancel
          </Button>
          <Button
            className="flex-1"
            onClick={handleSubmit(onSubmit)}
            disabled={!isValid || isSubmitting}
            data-cy="learning-save-button"
          >
            {item ? "Save Changes" : "Create Item"}
          </Button>
        </DialogFooter>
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
