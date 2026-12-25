import {useSettings} from '../workspace/settings';

export function modelRoute() {
  const {modelProvider,modelOverrides}=useSettings.getState();
  const model=modelOverrides?.[modelProvider]?.trim();
  return {provider:modelProvider,...(model?{model}:{})};
}
