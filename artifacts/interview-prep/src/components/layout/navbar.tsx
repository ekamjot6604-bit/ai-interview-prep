import React from "react";
import { Link, useLocation } from "wouter";
import { LayoutDashboard, LogIn, Mic } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Navbar() {
  const [location] = useLocation();

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-8">
        <div className="flex items-center gap-2">
          <Link href="/" className="flex items-center gap-2">
            <div className="bg-primary text-primary-foreground p-1.5 rounded-md flex items-center justify-center">
              <Mic className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight">PrepMentor</span>
          </Link>
        </div>
        <nav className="flex items-center gap-4">
          <Link
            href="/dashboard"
            className={`text-sm font-medium transition-colors hover:text-primary ${
              location === "/dashboard" ? "text-foreground" : "text-muted-foreground"
            }`}
            data-testid="link-dashboard"
          >
            Dashboard
          </Link>
        </nav>
      </div>
    </header>
  );
}
