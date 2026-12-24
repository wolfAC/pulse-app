"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";

import { useToast } from "@/hooks/use-toast";
import { useCurrentEmail } from "@/hooks/use-auth-email";

import { useDeleteAIMemory, useUpdateAIMemory } from "../hooks/mutations";
import { useAIMemory } from "../hooks/queries";
import { CategoryRulesScreen } from "./category-rules-screen";

/** Settings → Assistant rules → Category rules. Owns reading, saving and the feedback toasts. */
export function CategoryRulesPage() {
  const router = useRouter();
  const { toast } = useToast();
  const email = useCurrentEmail();
  const { entries } = useAIMemory(email);
  const updateMemory = useUpdateAIMemory();
  const deleteMemory = useDeleteAIMemory();

  const rules = useMemo(() => entries.filter((e) => e.kind === "category_rule"), [entries]);

  const fail = (title: string) => (error: unknown) =>
    toast({
      variant: "destructive",
      title,
      description: error instanceof Error ? error.message : "Something went wrong.",
    });

  return (
    <CategoryRulesScreen
      entries={rules}
      onBack={() => router.back()}
      onUpdate={(id, content) =>
        updateMemory.mutate(
          { id, content },
          {
            onSuccess: () => toast({ title: "Category updated", description: "The assistant will use your change." }),
            onError: fail("Couldn't update category"),
          },
        )
      }
      onDelete={(id) =>
        deleteMemory.mutate(id, {
          onSuccess: () => toast({ title: "Rule removed", description: "The assistant has forgotten that." }),
          onError: fail("Couldn't remove rule"),
        })
      }
    />
  );
}
