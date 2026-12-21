const getOriginalCoordinatesForMask = (
    scaledX: number,
    scaledY: number,
    width: number,
    height: number,
    imageProps: { width: number; height: number; x: number; y: number },
    originalImage: { width: number; height: number }
) => {
  const scaleX = originalImage.width / imageProps.width;
  const scaleY = originalImage.height / imageProps.height;
  return {
      x: (scaledX - imageProps.x) * scaleX,
      y: (scaledY - imageProps.y) * scaleY,
      width: width * scaleX,
      height: height * scaleY,
  };
};
const reverseGetOriginalCoordinatesForMask = (
    originalX: number,
    originalY: number,
    originalWidth: number,
    originalHeight: number,
    imageProps: { width: number; height: number; x: number; y: number },
    originalImage: { width: number; height: number }
) => {
  const scaleX = imageProps.width / originalImage.width;
  const scaleY = imageProps.height / originalImage.height;
  return {    
      x: originalX * scaleX + imageProps.x,
      y: originalY * scaleY + imageProps.y,
      width: originalWidth * scaleX,
      height: originalHeight * scaleY,
  };
};
export { getOriginalCoordinatesForMask, reverseGetOriginalCoordinatesForMask };

