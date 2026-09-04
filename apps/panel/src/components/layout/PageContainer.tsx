import { cn } from "../../lib/cn.js";
import type { PageContainerProps } from "./PageContainer.types.js";

export function PageContainer({ className, ...props }: PageContainerProps) {
  return <div className={cn("mx-auto w-full max-w-[1600px]", className)} {...props} />;
}
