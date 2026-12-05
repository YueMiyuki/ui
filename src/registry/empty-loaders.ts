"use client";

import type { ComponentType } from "react";
import type { PointerShowModule } from "@/site/pointer-show";

export const demoLoaders: Record<string, () => Promise<{ default: ComponentType }>> = {};
export const showLoaders: Record<string, () => Promise<PointerShowModule>> = {};
