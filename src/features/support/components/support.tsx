"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  EMAILJS_PUBLIC_KEY,
  EMAILJS_SERVICE_ID,
  EMAILJS_TEMPLATE_ID,
} from "@/lib/constants/app.constants";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/AuthProvider";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Mail,
  Send,
} from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { CATEGORIES, PLACEHOLDERS, SUBJECTS } from "../constants";
import { SupportFormData } from "../types";
import { useMobileContext } from "@/src/contexts/mobile-context";

export default function SupportPage() {
  const { currentEmail, user } = useAuth();
  const userName = user?.name ?? "";
  const { isMobile } = useMobileContext();

  const [status, setStatus] = useState<
    "idle" | "sending" | "success" | "error"
  >("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<SupportFormData>({
    defaultValues: {
      category: "feedback",
      subject: "",
      message: "",
      replyTo: currentEmail ?? "",
    },
    mode: "onChange",
  });

  const category = watch("category");
  const selectedMeta = CATEGORIES.find((c) => c.id === category)!;

  const onSubmit = async (data: SupportFormData) => {
    if (!data.message.trim()) return;
    setStatus("sending");
    setErrorMsg("");
    try {
      const emailjs = await import("@emailjs/browser");
      await emailjs.default.send(
        EMAILJS_SERVICE_ID,
        EMAILJS_TEMPLATE_ID,
        {
          name: userName || data.replyTo || "Pulse User",
          email: data.replyTo || "no-reply@pulse.app",
          category: SUBJECTS[data.category],
          subject:
            data.subject ||
            `${SUBJECTS[data.category]} from ${userName || data.replyTo || "Pulse User"}`,
          message: data.message,
          time: (() => {
            const now = new Date();
            const dd = String(now.getDate()).padStart(2, "0");
            const mm = String(now.getMonth() + 1).padStart(2, "0");
            const t = now.toLocaleTimeString("en-IN", { timeStyle: "short" });
            return `${dd}-${mm}-${now.getFullYear()}, ${t}`;
          })(),
        },
        EMAILJS_PUBLIC_KEY,
      );
      setStatus("success");
    } catch {
      setErrorMsg("Failed to send. Please try again or email us directly.");
      setStatus("error");
    }
  };

  const handleReset = () => {
    setStatus("idle");
    setErrorMsg("");
    reset({
      category: "feedback",
      subject: "",
      message: "",
      replyTo: currentEmail ?? "",
    });
  };

  return (
    <div className="flex flex-col px-4 pt-4 lg:px-6 lg:pt-6 h-full overflow-hidden">
      <PageHeader
        title="Support"
        description="Get help, report bugs, or share feedback"
      />

      <div
        className={`flex-1 overflow-y-auto no-scrollbar ${isMobile ? "pb-dock" : "pb-4"}`}
      >
        <div className="space-y-6 max-w-2xl pt-4">
          {status === "success" ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
                <div className="icon-tile size-16 rounded-2xl text-success">
                  <CheckCircle2 className="size-8" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <p className="text-base font-semibold tracking-tight">Message sent!</p>
                  <p className="text-sm text-muted-foreground max-w-xs">
                    Thanks for reaching out. We&apos;ll get back to you
                    {watch("replyTo") ? ` at ${watch("replyTo")}` : ""} as soon
                    as possible.
                  </p>
                </div>
                <div className="flex gap-3 pt-1">
                  <Button variant="outline" onClick={handleReset}>
                    Send another
                  </Button>
                  <Button onClick={() => window.history.back()}>Go back</Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <span className="icon-tile size-8 rounded-lg text-primary-emphasis">
                      <HelpCircle className="size-4" aria-hidden="true" />
                    </span>
                    <div>
                      <CardTitle className="text-[0.9375rem] tracking-tight">Type</CardTitle>
                      <CardDescription>
                        What kind of message is this?
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div
                    className="grid grid-cols-3 gap-3"
                    role="radiogroup"
                    aria-label="Message type"
                  >
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        role="radio"
                        aria-checked={category === cat.id}
                        onClick={() => setValue("category", cat.id)}
                        className={cn(
                          "pressable flex min-h-11 flex-col items-start gap-2 rounded-xl border p-3.5 text-left",
                          category === cat.id
                            ? cn(
                                cat.activeColor,
                                "ring-2",
                                cat.ring,
                              )
                            : "border-transparent bg-foreground/[0.04] text-muted-foreground hover:bg-foreground/[0.07]",
                        )}
                      >
                        <div
                          className={cn(
                            "rounded-xl p-1.5",
                            category === cat.id
                              ? cat.activeColor
                              : "bg-foreground/[0.06]",
                          )}
                        >
                          <cat.icon className="size-4" aria-hidden="true" />
                        </div>
                        <div>
                          <p className="text-xs font-semibold leading-tight">
                            {cat.label}
                          </p>
                          <p className="text-[11px] text-muted-foreground leading-snug mt-0.5 hidden sm:block">
                            {cat.description}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <span className="icon-tile size-8 rounded-lg text-primary-emphasis">
                      <Mail className="size-4" aria-hidden="true" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-[0.9375rem] tracking-tight">Message</CardTitle>
                        <Badge
                          variant="outline"
                          className={cn("text-[11px]", selectedMeta.badgeClass)}
                        >
                          {selectedMeta.label}
                        </Badge>
                      </div>
                      <CardDescription>
                        Fill in the details below
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="replyTo">Your email</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" aria-hidden="true" />
                      <Controller
                        control={control}
                        name="replyTo"
                        render={({ field }) => (
                          <Input
                            {...field}
                            id="replyTo"
                            type="email"
                            inputMode="email"
                            placeholder="you@example.com"
                            className="h-11 pl-9"
                          />
                        )}
                      />
                    </div>
                  </div>

                  <Separator />

                  <div className="space-y-2">
                    <Label htmlFor="subject">
                      Subject{" "}
                      <span className="text-muted-foreground font-normal">
                        (optional)
                      </span>
                    </Label>
                    <Controller
                      control={control}
                      name="subject"
                      render={({ field }) => (
                        <Input
                          {...field}
                          id="subject"
                          placeholder={`${SUBJECTS[category]} — short summary`}
                          className="h-11"
                        />
                      )}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="message">Message</Label>
                    <Controller
                      control={control}
                      name="message"
                      rules={{ required: "Message is required" }}
                      render={({ field }) => (
                        <Textarea
                          {...field}
                          id="message"
                          placeholder={PLACEHOLDERS[category]}
                          rows={6}
                          aria-invalid={!!errors.message}
                          aria-describedby={errors.message ? "message-error" : undefined}
                          className="resize-none text-sm leading-relaxed"
                        />
                      )}
                    />
                    <div className="flex justify-between items-center">
                      {errors.message && (
                        <p id="message-error" role="alert" className="text-xs text-destructive">
                          {errors.message.message}
                        </p>
                      )}
                      <p className="text-[11px] tabular-nums text-muted-foreground">
                        {watch("message").length} characters
                      </p>
                    </div>
                  </div>

                  {status === "error" && (
                    <div className="flex items-start gap-2 rounded-xl bg-destructive/12 p-3 text-sm text-destructive">
                      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                      {errorMsg}
                    </div>
                  )}

                  <Button
                    className="w-full h-11"
                    onClick={handleSubmit(onSubmit)}
                    disabled={!watch("message").trim() || status === "sending"}
                  >
                    {status === "sending" ? (
                      <span className="flex items-center gap-2">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                        Sending…
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <Send className="size-4" aria-hidden="true" />
                        Send {selectedMeta.label}
                      </span>
                    )}
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <span className="icon-tile size-8 rounded-lg text-primary-emphasis">
                      <ExternalLink className="size-4" aria-hidden="true" />
                    </span>
                    <div>
                      <CardTitle className="text-[0.9375rem] tracking-tight">Direct Contact</CardTitle>
                      <CardDescription>
                        Prefer to email us directly?
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <a
                    href="mailto:support.pulse.app@gmail.com"
                    className="flex min-h-11 items-center gap-2 text-sm text-primary-emphasis underline underline-offset-2"
                  >
                    <Mail className="size-4" aria-hidden="true" />
                    support.pulse.app@gmail.com
                    <ExternalLink className="size-3" aria-hidden="true" />
                  </a>
                  <p className="text-xs text-muted-foreground mt-2">
                    We typically respond within 24–48 hours.
                  </p>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
