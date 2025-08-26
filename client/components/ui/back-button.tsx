import React from "react";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "./button";
import { cn } from "@/lib/utils";

interface BackButtonProps {
  onClick?: () => void;
  variant?: "button" | "icon" | "ghost";
  className?: string;
  useHistory?: boolean;
  children?: React.ReactNode;
}

export function BackButton({
  onClick,
  variant = "ghost",
  className,
  useHistory = false,
  children = "Back",
}: BackButtonProps) {
  const navigate = useNavigate();

  const handleClick = () => {
    if (onClick) {
      onClick();
    } else if (useHistory) {
      window.history.back();
    } else {
      navigate(-1);
    }
  };

  if (variant === "icon") {
    return (
      <button
        onClick={handleClick}
        className={cn(
          "p-2 bg-white rounded-full shadow-md hover:shadow-lg transition-shadow z-30",
          className,
        )}
        aria-label="Go back"
      >
        <ArrowLeft className="h-5 w-5 text-gray-700" />
      </button>
    );
  }

  return (
    <Button
      variant={variant === "button" ? "outline" : "ghost"}
      onClick={handleClick}
      className={cn("flex items-center z-30", className)}
    >
      <ArrowLeft className="h-4 w-4 mr-2" />
      {children}
    </Button>
  );
}
