// Les documents antérieurs au réglage reçoivent une priorité effective de 100.
export function orderedMedia(model, filter, sort, { skip=0, limit=10 }={}) {
  const match=model.find(filter).cast(model);
  const hidden=Object.fromEntries(Object.entries(model.schema.paths)
    .filter(([,path])=>path.options?.select===false).map(([key])=>[key,0]));
  const pipeline=[{$match:match},{$addFields:{order:{$ifNull:['$order',100]}}},
    {$sort:sort},{$skip:skip},{$limit:limit}];
  if(Object.keys(hidden).length)pipeline.push({$project:hidden});
  return model.aggregate(pipeline);
}
