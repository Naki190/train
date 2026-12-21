import cv2
import numpy as np
from tkinter import Tk, Label, Scale, Button, HORIZONTAL, filedialog
from PIL import Image, ImageTk
import atexit
import sys
import os

# Add parent directory to path so we can import tkinter_thread_fix
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')))
import tkinter_thread_fix

class ColorMasker:
    def __init__(self, lower_color, upper_color):
        self.lower_color = np.array(lower_color, dtype=np.uint8)
        self.upper_color = np.array(upper_color, dtype=np.uint8)

    def apply_mask(self, image):
        hsv_image = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)
        mask = cv2.inRange(hsv_image, self.lower_color, self.upper_color)
        # result = cv2.bitwise_and(image, image, mask=mask)
        
        mask = cv2.cvtColor(mask, cv2.COLOR_GRAY2BGR)
        return mask

class ColorMaskerUI:
    def __init__(self, root):
        self.root = root
        self.root.title("Color Masker Test")
        
        self.lower_h, self.lower_s, self.lower_v = 0, 0, 0
        self.upper_h, self.upper_s, self.upper_v = 179, 255, 255
        self.image = None
        self.masked_image = None
        self.img_tk = None  # Keep reference to prevent garbage collection

        # Load image button
        self.load_button = Button(root, text="Load Image", command=self.load_image)
        self.load_button.pack()

        # Scales for HSV range
        self.lower_hue = Scale(root, from_=0, to=179, orient=HORIZONTAL, label="Lower Hue", command=self.update_mask)
        self.lower_hue.pack()
        self.upper_hue = Scale(root, from_=0, to=179, orient=HORIZONTAL, label="Upper Hue", command=self.update_mask)
        self.upper_hue.pack()
        
        self.lower_sat = Scale(root, from_=0, to=255, orient=HORIZONTAL, label="Lower Saturation", command=self.update_mask)
        self.lower_sat.pack()
        self.upper_sat = Scale(root, from_=0, to=255, orient=HORIZONTAL, label="Upper Saturation", command=self.update_mask)
        self.upper_sat.pack()
        
        self.lower_val = Scale(root, from_=0, to=255, orient=HORIZONTAL, label="Lower Value", command=self.update_mask)
        self.lower_val.pack()
        self.upper_val = Scale(root, from_=0, to=255, orient=HORIZONTAL, label="Upper Value", command=self.update_mask)
        self.upper_val.pack()

        # Image display label
        self.image_label = Label(root)
        self.image_label.pack()
        
        # Handle cleanup properly on window close
        self.root.protocol("WM_DELETE_WINDOW", self.cleanup)

    def cleanup(self):
        # Clean up resources before closing
        self.image = None
        self.masked_image = None
        self.img_tk = None
        self.root.destroy()

    def load_image(self):
        # Load an image from file
        file_path = filedialog.askopenfilename()
        if file_path:
            self.image = cv2.imread(file_path)
            self.update_image(self.image)

    def update_image(self, image):
        # Convert the image to display in tkinter
        image_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        img = Image.fromarray(image_rgb)
        self.img_tk = ImageTk.PhotoImage(img)  # Store reference
        self.image_label.config(image=self.img_tk)

    def update_mask(self, event=None):
        # Update HSV values from scales
        self.lower_h = self.lower_hue.get()
        self.upper_h = self.upper_hue.get()
        self.lower_s = self.lower_sat.get()
        self.upper_s = self.upper_sat.get()
        self.lower_v = self.lower_val.get()
        self.upper_v = self.upper_val.get()

        if self.image is not None:
            # Apply mask with updated values
            color_masker = ColorMasker(
                lower_color=[self.lower_h, self.lower_s, self.lower_v],
                upper_color=[self.upper_h, self.upper_s, self.upper_v]
            )
            self.masked_image = color_masker.apply_mask(self.image)
            self.update_image(self.masked_image)

def cleanup_tk_resources():
    # Cleanup any remaining Tkinter resources
    try:
        Tk().destroy()
    except:
        pass

if __name__ == "__main__":
    # TkInter thread fix is already installed when imported
    root = Tk()
    app = ColorMaskerUI(root)
    root.mainloop()
