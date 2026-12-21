import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { Switch } from "../../components/ui/switch";
import { DialogDescription } from "@radix-ui/react-dialog";
import { useAnnotationStore } from "../store/annotation-store";
import { useMainStore } from "../store/main-store";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../ui/tabs";
const SettingAnnotation = ({
  showSettingsAnnotation,
  setShowSettingsAnnotation,
}: {
  showSettingsAnnotation: boolean;
  setShowSettingsAnnotation: (show: boolean) => void;
}) => {
  const {
    autoSave,
    keepAnnotation,
    autoCreateAnnotation,
    setAutoSave,
    setKeepAnnotation,
    setAutoCreateAnnotation,
  } = useAnnotationStore();
  const { typeDataset } = useMainStore();
  return (
    <Dialog
      open={showSettingsAnnotation}
      onOpenChange={setShowSettingsAnnotation}
    >
      <DialogContent className="w-full max-w-screen-md p-6 space-y-6">
        <DialogHeader className="space-y-2">
          <DialogTitle className="text-2xl font-bold tracking-tight">
            Annotation Settings
          </DialogTitle>
        </DialogHeader>
        <Tabs defaultValue="setting" className="w-full">
          <TabsList className="border-b rounded-none shadow-none bg-transparent w-full justify-start">
            <TabsTrigger
              className="rounded-none text-base py-2 data-[state=active]:border-b-2 data-[state=active]:border-black data-[state=active]:text-black"
              value="setting"
            >
              Setting
            </TabsTrigger>
            <TabsTrigger
              className="rounded-none text-base py-2 data-[state=active]:border-b-2 data-[state=active]:border-black data-[state=active]:text-black"
              value="help"
            >
              Help
            </TabsTrigger>
          </TabsList>
          <TabsContent value="setting">
            <div className="flex flex-col divide-y divide-border">
              <div className="flex items-center justify-between py-4">
                <div className="space-y-1">
                  <DialogTitle className="text-base font-semibold">
                    Auto Save
                  </DialogTitle>
                  <DialogDescription className="text-sm text-muted-foreground">
                    Automatically save annotations when completed
                  </DialogDescription>
                </div>
                <Switch
                  checked={autoSave}
                  onCheckedChange={setAutoSave}
                  className="data-[state=checked]:bg-primary"
                />
              </div>
              <div className="flex items-center justify-between py-4">
                <div className="space-y-1">
                  <DialogTitle className="text-base font-semibold">
                    Keep Annotations
                  </DialogTitle>
                  <DialogDescription className="text-sm text-muted-foreground">
                    Preserve annotations when switching images
                  </DialogDescription>
                </div>
                <Switch
                  checked={keepAnnotation}
                  onCheckedChange={setKeepAnnotation}
                  className="data-[state=checked]:bg-primary"
                />
              </div>
              {(typeDataset === "blue" || typeDataset === "seg") && (
                <div className="flex items-center justify-between py-4">
                  <div className="space-y-1">
                    <DialogTitle className="text-base font-semibold">
                      Auto Create Annotation
                    </DialogTitle>
                    <DialogDescription className="text-sm text-muted-foreground">
                      Auto create annotation when switching images, if not, you
                      need to key 0 to create annotation
                    </DialogDescription>
                  </div>
                  <Switch
                    checked={autoCreateAnnotation}
                    onCheckedChange={setAutoCreateAnnotation}
                    className="data-[state=checked]:bg-primary"
                  />
                </div>
              )}
            </div>
          </TabsContent>
          <TabsContent value="help">
            <div className="flex flex-col divide-y divide-border">
              <div className="flex items-center justify-between py-4">
                <div className="space-y-1">
                  <DialogTitle className="text-base font-semibold">
                    Key D
                  </DialogTitle>
                  <DialogDescription className="text-sm text-muted-foreground">
                    Next item to Annotation
                  </DialogDescription>
                </div>
              </div>
              <div className="flex items-center justify-between py-4">
                <div className="space-y-1">
                  <DialogTitle className="text-base font-semibold">
                    Key A
                  </DialogTitle>
                  <DialogDescription className="text-sm text-muted-foreground">
                    Press item to Annotation
                  </DialogDescription>
                </div>
              </div>
              <div className="flex items-center justify-between py-4">
                <div className="space-y-1">
                  <DialogTitle className="text-base font-semibold">
                    Key Ctrl + Enter
                  </DialogTitle>
                  <DialogDescription className="text-sm text-muted-foreground">
                    Save annotation
                  </DialogDescription>
                </div>
              </div>
              <div className="flex items-center justify-between py-4">
                <div className="space-y-1">
                  <DialogTitle className="text-base font-semibold">
                    Key Number (1-9)
                  </DialogTitle>
                  <DialogDescription className="text-sm text-muted-foreground">
                    Key number to create a label according to the created label,
                    if bigger than 9, it will click the label
                  </DialogDescription>
                </div>
              </div>
              <div className="flex items-center justify-between py-4">
                <div className="space-y-1">
                  <DialogTitle className="text-base font-semibold">
                    Key 0
                  </DialogTitle>
                  <DialogDescription className="text-sm text-muted-foreground">
                    If auto create annotation is not enabled, you need to key 0 to create annotation with tool BlueTool or RedTool
                  </DialogDescription>
                </div>
              </div>
              <div className="flex items-center justify-between py-4">
                <div className="space-y-1">
                  <DialogTitle className="text-base font-semibold">
                    Key Backspace or Delete
                  </DialogTitle>
                  <DialogDescription className="text-sm text-muted-foreground">
                    Delete label into annotation
                  </DialogDescription>
                </div>

              </div>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
export default SettingAnnotation;
