// One art-direction preset for the v11 exploration. Colours are interpretive
// sRGB paint swatches. Distances and the occlusion radius are in model metres.
export const summerMorning = {
  sun: {direction:[.72,.69,-.82], colour:'#ffdfad', intensity:3.98},
  skylight: {sky:'#b3dafa', ground:'#afa198', intensity:1.54},
  sky: {zenith:'#478dcc', horizon:'#ffe6bd', middle:'#a3d6ec', cloud:'#fff0d4', shadow:'#c5c9d3', cloudCover:.54, shade:.36, reflection:.31, specular:.12},
  shadow: {resolution:2048, extent:55, snap:16, bias:-.00017, normalBias:.083, softness:1.48},
  air: {distance:355, colour:'#b0cde0', warm:'#ffe2bb', shore:-.1},
  grade: {exposure:1.02, saturation:1.06, shadowTint:'#8597bd', black:.013, grain:.012, pencil:.19},
  contact: {radius:.66, strength:.76, footprint:.77, size:2048, extent:1024, centre:[-586,-525]},
  bloom: {threshold:1.06, strength:.14},
  detail: {pixelRatio:1.3, pixelBudget:1650000, movingBudget:820000, targetFPS:30, fadeStart:22, fadeEnd:105, weathering:1},
  paint:{
    ivory:'#f0e2c0', plaster:'#e7ceaa', butter:'#edcf94', stone:'#a89888', rock:'#968277',
    timber:'#9f704e', hearth:'#80563f', oak:'#704534', pine:'#be9669', deck:'#c29771', tar:'#503630',
    sage:'#829f89', paleSage:'#b2c5ab', teal:'#416d70', blue:'#48687e', dark:'#293d46',
    zinc:'#486267', patina:'#48857f', clay:'#bd6546', red:'#ad4d33', iron:'#474746', brass:'#c38b46',
    glass:'#476577', rope:'#d3af79', canvas:'#edd4a4', linen:'#f9efd7', cloth:'#7f5544', horse:'#8d533b',
    sand:'#dec295', silt:'#caa272', loam:'#b49975', grass:'#929e60', road:'#b69d83', lime:'#ccb392',
    olive:'#899541', willow:'#749856', leaf:'#557e51', scrub:'#9ea64f', bark:'#755340',
    river:'#428893'
  }
};
export type SummerLook=typeof summerMorning;
export type Paint=keyof SummerLook['paint'];
