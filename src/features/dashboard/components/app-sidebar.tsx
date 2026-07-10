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
import { logout } from "@/store/slices/auth";
import { setActiveContext } from "@/store/slices/app";
import { LogOut } from "lucide-react";
import { cn, getInitials } from "@/lib/utils";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useAuth } from "@/providers/AuthProvider";
import { RootState } from "@/store";
import { AppSidebarProps } from "../types";
import {
  primaryNavItems,
  secondaryNavItems,
} from "@/features/navigation/constants";
import { ContextLogoMenu } from "@/components/ui/context-logo-menu";
import type { ActiveContext } from "@/store/slices/app";

export function AppSidebar(_props: AppSidebarProps) {
  const pathname = usePathname();
  const dispatch = useDispatch();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const navItemOrder = useSelector(
    (state: RootState) => state.app.navItemOrder,
  );
  const activeContext = useSelector(
    (state: RootState) => state.app.activeContext,
  );

  const orderedPrimaryItems = navItemOrder?.length
    ? navItemOrder
        .map((href) => primaryNavItems.find((i) => i.href === href))
        .filter(Boolean as unknown as <T>(x: T | undefined) => x is T)
    : primaryNavItems;

  const [signOutDialogOpen, setSignOutDialogOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    dispatch(logout());
    router.replace("/login");
  };

  return (
    <>
      <Sidebar collapsible="icon">
        {/* Header */}
        <SidebarHeader className="h-14 justify-center border-b border-sidebar-border p-0">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                size="lg"
                className="gap-3 overflow-visible"
              >
                <div>
                  <ContextLogoMenu
                    activeContext={activeContext}
                    onContextChange={(ctx: ActiveContext) =>
                      dispatch(setActiveContext(ctx))
                    }
                  />
                  {/* Hide when collapsed */}
                  <Link
                    href="/"
                    className="flex flex-col gap-0.5 leading-none group-data-[collapsible=icon]:hidden"
                  >
                    <span className="font-semibold">Pulse</span>
                    <span
                      className={cn(
                        "text-xs",
                        activeContext !== "all"
                          ? "text-primary"
                          : "text-muted-foreground",
                      )}
                    >
                      {activeContext === "work"
                        ? "Work mode"
                        : activeContext === "personal"
                          ? "Personal mode"
                          : "Dashboard"}
                    </span>
                  </Link>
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
              You will be returned to the login screen. Any unsaved changes will
              be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row justify-end">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleSignOut}>
              Sign Out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
