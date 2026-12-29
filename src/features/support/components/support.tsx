"use client";

import { Check, Mail, MessageSquare } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { PlateScreen } from "@/components/layout/plate-screen";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Block, Row } from "@/components/ui/plate-parts";
import { Segments } from "@/components/ui/segments";
import { Textarea } from "@/components/ui/textarea";
import {
  EMAILJS_PUBLIC_KEY,
  EMAILJS_SERVICE_ID,
  EMAILJS_TEMPLATE_ID,
} from "@/lib/constants/app.constants";
import { PageTitle } from "@/features/settings/components/page-title";
import { useAuth } from "@/providers/AuthProvider";
import { CATEGORIES, PLACEHOLDERS, SUBJECTS } from "../constants";
import { SupportFormData } from "../types";

const EMAIL = "support.pulse.app@gmail.com";

export default function SupportPage() {
  const { currentEmail, user } = useAuth();
  const userName = user?.name ?? "";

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
          name: userName || data.replyTo || "Zenso User",
          email: data.replyTo || "no-reply@pulse.app",
          category: SUBJECTS[data.category],
          subject:
            data.subject ||
            `${SUBJECTS[data.category]} from ${userName || data.replyTo || "Zenso User"}`,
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
    <PlateScreen heading="Write to us" single>
      <PageTitle sub="Tell us what went wrong or what is missing" />
      {status === "success" ? (
        <EmptyState
          icon={Check}
          title="Message sent!"
          description={`Thanks for reaching out. We'll get back to you${watch("replyTo") ? ` at ${watch("replyTo")}` : ""} as soon as possible.`}
          action={{ label: "Send another", onClick: handleReset }}
          secondary={<Button variant="ghost" onClick={() => window.history.back()}>Go back</Button>}
        />
      ) : (
        <Block title="Write to us" lifted>
          <form className="flex max-w-lg flex-col gap-4 pt-2" onSubmit={handleSubmit(onSubmit)} noValidate>
            <div className="flex flex-col gap-1.5">
              <span className="text-[0.9375rem] font-semibold" aria-hidden="true">Type</span>
              <Segments label="Message type" value={category} options={CATEGORIES} onValueChange={(v) => setValue("category", v)} dataCy="support-type" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="subject">Subject</Label>
              <Controller
                control={control}
                name="subject"
                render={({ field }) => <Input {...field} id="subject" placeholder="A short summary, if you like" />}
              />
            </div>
            <div className="flex flex-col gap-1.5">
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
                    rows={4}
                    aria-invalid={!!errors.message}
                    aria-describedby={errors.message ? "message-error" : undefined}
                    className="resize-none"
                  />
                )}
              />
              {errors.message && (
                <p id="message-error" role="alert" className="text-[0.9375rem] text-destructive">{errors.message.message}</p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="replyTo">Your email, for our reply</Label>
              <Controller
                control={control}
                name="replyTo"
                render={({ field }) => <Input {...field} id="replyTo" type="email" inputMode="email" placeholder="you@example.com" />}
              />
            </div>
            {status === "error" && <p role="alert" className="text-destructive">{errorMsg}</p>}
            <Button type="submit" size="lg" icon={<MessageSquare />} disabled={!watch("message").trim() || status === "sending"}>
              {status === "sending" ? "Sending…" : "Send message"}
            </Button>
          </form>
        </Block>
      )}
      <Block title="Or email us" className="max-w-lg">
        <Row icon={Mail} title={<a href={`mailto:${EMAIL}`} className="underline underline-offset-4">{EMAIL}</a>} sub="We typically reply within 24 to 48 hours" />
      </Block>
    </PlateScreen>
  );
}
