import { Button } from "@/components/ui/button";
import { 
  Play, 
  Pause, 
  RotateCcw, 
  CheckCircle,
  Flag
} from "lucide-react";
import { MatchStatus } from "@/types";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface MatchControlsProps {
  status: MatchStatus;
  canUndo: boolean;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onUndo: () => void;
  onEnd: () => void;
}

export function MatchControls({
  status,
  canUndo,
  onStart,
  onPause,
  onResume,
  onUndo,
  onEnd,
}: MatchControlsProps) {
  if (status === 'scheduled') {
    return (
      <div className="flex justify-center">
        <Button size="lg" onClick={onStart} className="px-8">
          <Play className="mr-2 h-5 w-5" />
          Start Match
        </Button>
      </div>
    );
  }

  if (status === 'completed') {
    return (
      <div className="flex justify-center gap-4">
        <Button variant="outline" onClick={onUndo} disabled={!canUndo}>
          <RotateCcw className="mr-2 h-4 w-4" />
          Undo End
        </Button>
      </div>
    );
  }

  return (
    <div className="flex justify-center gap-3">
      <Button 
        variant="outline" 
        onClick={onUndo}
        disabled={!canUndo}
      >
        <RotateCcw className="mr-2 h-4 w-4" />
        Undo
      </Button>
      
      {status === 'in_progress' ? (
        <Button variant="outline" onClick={onPause}>
          <Pause className="mr-2 h-4 w-4" />
          Pause
        </Button>
      ) : status === 'paused' ? (
        <Button onClick={onResume}>
          <Play className="mr-2 h-4 w-4" />
          Resume
        </Button>
      ) : null}
      
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="destructive">
            <Flag className="mr-2 h-4 w-4" />
            End Match
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>End Match Early?</AlertDialogTitle>
            <AlertDialogDescription>
              This will end the match with the current scores. The player with more sets won will be declared the winner. This action can be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={onEnd}>End Match</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
