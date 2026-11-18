/**
 * Page/file navigation contract for a multi-page source project.
 * The page chooser follows HTML source only when the editor currently
 * displays the active HTML page. A deliberately selected CSS/JS/asset
 * remains selected across page changes (shared site-resource editing).
 * Choosing an HTML file explicitly opens that page in the canvas.
 */
const html=path=>/\.html?$/i.test(path);
const own=(project,path)=>project?.files?.some(file=>file.path===path)===true;
const page=(project,path)=>own(project,path)&&html(path);

export function planSourcePageSelection(project,currentFile,nextPage){
 if(!page(project,nextPage))throw Error('目标页面不是当前项目内的 HTML 文件');
 return {entry:nextPage,
  file:currentFile===project.entry?nextPage:currentFile,
  pageChanged:nextPage!==project.entry,
  fileChanged:currentFile===project.entry&&nextPage!==currentFile};
}

export function planSourceFileSelection(project,nextFile){
 if(!own(project,nextFile))throw Error('所选文件不存在于当前项目');
 return {entry:page(project,nextFile)?nextFile:project.entry,
  file:nextFile,pageChanged:page(project,nextFile)&&nextFile!==project.entry,
  fileChanged:true};
}
