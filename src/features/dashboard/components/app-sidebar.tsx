"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { LogOut } from "lucide-react";
import { getInitials } from "@/lib/utils";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";
import { useAuth } from "@/providers/AuthProvider";
import { AppSidebarProps } from "../types";
import {
  orderNavItems,
  secondaryNavItems,
} from "@/features/navigation/constants";
import { ContextSwitcher } from "@/components/ui/context-switcher";
import { ZenbuIcon } from "@/components/ui/zenbu-logo";
import type { ActiveContext } from "@/lib/prefs/types";

export function AppSidebar(_props: AppSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const navItemOrder = usePrefs((p) => p.navItemOrder).data;
  const activeContext = usePrefs((p) => p.activeContext).data ?? "all";
  const updatePrefs = useUpdatePrefs();

  const orderedPrimaryItems = orderNavItems(navItemOrder);

  const [signOutDialogOpen, setSignOutDialogOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    router.replace("/login");
  };

  return (
    <>
      <Sidebar collapsible="icon">
        {/* Header */}
        <SidebarHeader className="h-14 justify-center border-b border-sidebar-border p-0">
          {/* Collapsed rail: centre the logo in the rail instead of leaving it at the left edge */}
          <SidebarMenu className="group-data-[collapsible=icon]:items-center">
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                size="lg"
                // Brand header, not a nav item: no hover/press highlight.
                className="gap-0.5 overflow-visible hover:bg-transparent hover:text-sidebar-foreground active:bg-transparent active:text-sidebar-foreground"
              >
                <div>
                  {/* The logo's z starts the wordmark: z + "enbu". The text is
                      pulled in to sit beside the z on the same baseline. */}
                  <div className="relative size-8 shrink-0" data-cy="sidebar-logo">
                    <ZenbuIcon className="absolute inset-0 m-auto size-6" />
                  </div>
                  <span
                    data-cy="sidebar-wordmark"
                    className="-ml-2.25 translate-y-0.5 text-[22px] leading-none font-semibold tracking-[-0.03em] text-sidebar-foreground group-data-[collapsible=icon]:hidden"
                  >
                    enbu
                  </span>
                  <ContextSwitcher
                    className="ml-2.5 border-l border-sidebar-border pl-2 group-data-[collapsible=icon]:hidden"
                    activeContext={activeContext}
                    onContextChange={(ctx: ActiveContext) =>
                      updatePrefs.mutate({ activeContext: ctx })
                    }
                  />
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        {/* Content */}
        <SidebarContent role="navigation" aria-label="Main navigation">
          {/* Main */}
          <SidebarGroup>
            <SidebarGroupLabel>Main</SidebarGroupLabel>

            <SidebarGroupContent>
              <SidebarMenu>
                {orderedPrimaryItems.map((item) => {
                  const isActive =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);

                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActive}
                        tooltip={item.label}
                      >
                        <Link href={item.href} aria-current={isActive ? "page" : undefined}>
                          <item.icon className="size-4" />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          {/* Support */}
          <SidebarGroup>
            <SidebarGroupLabel>Support</SidebarGroupLabel>

            <SidebarGroupContent>
              <SidebarMenu>
                {secondaryNavItems.map((item) => {
                  const isActive =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);

                  return (
                    <SidebarMenuItem key={item.label}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActive}
                        tooltip={item.label}
                      >
                        <Link href={item.href} aria-current={isActive ? "page" : undefined}>
                          <item.icon className="size-4" />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        {/* Footer */}
        <SidebarFooter className="border-t border-sidebar-border pt-2">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" className="gap-3">
                <Avatar className="size-8">
                  <AvatarImage src={user?.avatar} alt={user?.name ?? "User"} />
                  <AvatarFallback className="bg-primary/10 text-primary text-lg font-medium">
                    {getInitials(user?.name)}
                  </AvatarFallback>
                </Avatar>

                {/* Hide when collapsed */}
                <div className="flex flex-col gap-0.5 leading-none group-data-[collapsible=icon]:hidden">
                  <span className="font-medium text-sm truncate">
                    {user?.name ?? "—"}
                  </span>
                  <span className="text-xs text-muted-foreground truncate">
                    {user?.email ?? "—"}
                  </span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip="Sign Out"
                className="text-muted-foreground hover:text-destructive"
                onClick={() => setSignOutDialogOpen(true)}
              >
                <LogOut className="size-4" />
                <span>Sign Out</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>

      {/* Sign Out Confirmation Dialog — rendered outside Sidebar to avoid z-index issues */}
      <AlertDialog open={signOutDialogOpen} onOpenChange={setSignOutDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out?</AlertDialogTitle>
            <AlertDialogDescription>
              You will be returned to the login screen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row gap-2">
            <AlertDialogCancel className="flex-1">Cancel</AlertDialogCancel>
            <AlertDialogAction className="flex-1" onClick={handleSignOut}>
              Sign Out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
