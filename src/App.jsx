import { useEffect, useRef, useState } from 'react'

const sections = [
  ['quick-start', '快速开始'],
  ['install-guide', '安装图解'],
  ['settings', '设置说明'],
  ['workflow', '保存与导出'],
  ['uv', 'UV 图层'],
  ['shortcuts', '快捷键'],
  ['faq', '常见问题'],
]

const installSteps = [
  {
    image: '/install-guide/01-package-folder.png',
    title: '保留完整安装包',
    text: '解压后不要只拷贝单个 JSX 文件。保留 AutoExportTGA 文件夹内的全部文件，再双击“安装插件.bat”。',
  },
  {
    image: '/install-guide/02-open-extension.png',
    title: '在 Photoshop 中打开插件',
    text: '重新打开 Photoshop 后，进入“窗口 > 扩展功能 > 自动导出图片插件”。',
  },
  {
    image: '/install-guide/03-open-settings.png',
    title: '进入设置窗口',
    text: '点击面板中的“打开设置 / 安装窗口”，开始设置源 PSD、导出目录和导出格式。',
  },
  {
    image: '/install-guide/04-configure-paths.png',
    title: '设置路径并安装保存事件',
    text: '添加一个或多个 PSD 源文件夹和导出目标文件夹，最后点击“保存设置并安装”。',
  },
  {
    image: '/install-guide/05-set-shortcut.png',
    title: '可选：设置 UV 快捷键',
    text: '点击“设置 UV 原生快捷键”，按下想绑定的按键并保存。完全重启 Photoshop 后生效。',
  },
]

const defaultAnnotations = {
  1: {
    image: '/install-guide/01-package-folder.png',
    width: 864,
    height: 450,
    title: '双击安装插件.bat',
    text: '保持整个 AutoExportTGA 文件夹完整，再运行安装入口。',
    boxes: [{ x: 18, y: 208, width: 172, height: 35 }],
    arrow: 'M 385 150 L 118 225',
    label: { x: 386, y: 118, width: 270, text: '双击“安装插件.bat”' },
  },
  2: {
    image: '/install-guide/02-open-extension.png',
    width: 927,
    height: 899,
    cropHeight: 575,
    title: '从扩展功能打开插件',
    text: '重启 Photoshop 后，在窗口菜单的扩展功能中点击自动导出图片插件。',
    boxes: [{ x: 758, y: 116, width: 156, height: 28 }],
    arrow: 'M 462 277 L 832 143',
    label: { x: 210, y: 260, width: 250, text: '窗口 > 扩展功能' },
  },
  3: {
    image: '/install-guide/03-open-settings.png',
    width: 365,
    height: 450,
    title: '打开设置 / 安装窗口',
    text: '点击蓝色按钮，进入导出规则设置页面。',
    boxes: [{ x: 16, y: 135, width: 313, height: 39 }],
    arrow: 'M 280 76 L 187 137',
    label: { x: 67, y: 49, width: 216, text: '点击这里进入设置' },
  },
  4: {
    image: '/install-guide/04-configure-paths.png',
    width: 719,
    height: 678,
    title: '设置源目录和导出目录',
    text: '保存源目录中的 PSD 时，会向列表里的所有目标目录导出同名贴图。',
    boxes: [
      { x: 28, y: 85, width: 656, height: 46 },
      { x: 28, y: 154, width: 656, height: 84 },
    ],
    arrow: 'M 536 55 L 359 88',
    label: { x: 420, y: 25, width: 250, text: '添加 PSD 源文件夹' },
  },
  5: {
    image: '/install-guide/05-set-shortcut.png',
    width: 468,
    height: 222,
    title: '按下想绑定的 UV 快捷键',
    text: '例如按 F2 或 Ctrl+Alt+U，再点击保存快捷键。',
    boxes: [{ x: 21, y: 132, width: 426, height: 26 }],
    arrow: 'M 364 74 L 234 132',
    label: { x: 235, y: 44, width: 202, text: '在输入框中按键' },
  },
}

const annotationStorageKey = 'autoexporttga-install-annotations'

function cloneAnnotation(annotation) {
  return JSON.parse(JSON.stringify(annotation))
}

function getSavedAnnotations() {
  try {
    return JSON.parse(window.localStorage.getItem(annotationStorageKey)) || {}
  } catch {
    return {}
  }
}

function getAnnotation(step) {
  const saved = getSavedAnnotations()[step]
  return saved ? cloneAnnotation(saved) : cloneAnnotation(defaultAnnotations[step])
}

function moveArrowEnd(arrow, xOffset, yOffset) {
  const parts = arrow.match(/^M\s+(-?\d+)\s+(-?\d+)\s+L\s+(-?\d+)\s+(-?\d+)$/)
  if (!parts) {
    return arrow
  }

  return `M ${parts[1]} ${parts[2]} L ${Number(parts[3]) + xOffset} ${Number(parts[4]) + yOffset}`
}

function moveArrowStart(arrow, xOffset, yOffset) {
  const parts = arrow.match(/^M\s+(-?\d+)\s+(-?\d+)\s+L\s+(-?\d+)\s+(-?\d+)$/)
  if (!parts) {
    return arrow
  }

  return `M ${Number(parts[1]) + xOffset} ${Number(parts[2]) + yOffset} L ${parts[3]} ${parts[4]}`
}

function clipPointToRectEdge(point, toward, rect) {
  const isInside = point.x >= rect.x && point.x <= rect.x + rect.width &&
    point.y >= rect.y && point.y <= rect.y + rect.height

  if (!isInside) {
    return point
  }

  const deltaX = toward.x - point.x
  const deltaY = toward.y - point.y
  const intersections = []

  if (deltaX) {
    intersections.push((rect.x - point.x) / deltaX)
    intersections.push((rect.x + rect.width - point.x) / deltaX)
  }
  if (deltaY) {
    intersections.push((rect.y - point.y) / deltaY)
    intersections.push((rect.y + rect.height - point.y) / deltaY)
  }

  const distance = intersections
    .filter((value) => value >= 0)
    .sort((first, second) => first - second)[0]

  return Number.isFinite(distance)
    ? { x: point.x + deltaX * distance, y: point.y + deltaY * distance }
    : point
}

function getConnectionPath(annotation) {
  const parts = annotation.arrow.match(/^M\s+(-?\d+)\s+(-?\d+)\s+L\s+(-?\d+)\s+(-?\d+)$/)
  if (!parts || !annotation.boxes.length) {
    return annotation.arrow
  }

  const end = { x: Number(parts[3]), y: Number(parts[4]) }
  const labelCenter = {
    x: annotation.label.x + annotation.label.width / 2,
    y: annotation.label.y + 17,
  }
  const clippedEnd = clipPointToRectEdge(end, labelCenter, annotation.boxes[0])

  return `M ${labelCenter.x} ${labelCenter.y} L ${clippedEnd.x} ${clippedEnd.y}`
}

function AnnotationImage({ step, annotation: annotationOverride }) {
  const annotation = annotationOverride || getAnnotation(step)
  const displayHeight = annotation.cropHeight || annotation.height
  const connectionPath = getConnectionPath(annotation)

  return (
    <div className="annotated-shot" style={{ maxWidth: annotation.width, aspectRatio: `${annotation.width} / ${displayHeight}` }}>
      <img src={annotation.image} alt={annotation.title} />
      <svg viewBox={`0 0 ${annotation.width} ${displayHeight}`} aria-hidden="true">
        {annotation.boxes.map((box) => (
          <rect className="annotation-box" key={`${box.x}-${box.y}`} {...box} />
        ))}
        <path className="annotation-arrow" d={connectionPath} />
        <text className="annotation-label" x={annotation.label.x + 12} y={annotation.label.y + 22}>{annotation.label.text}</text>
      </svg>
    </div>
  )
}

function AnnotationPage({ step }) {
  const [annotation, setAnnotation] = useState(() => getAnnotation(step))
  const [selectedBox, setSelectedBox] = useState(0)

  if (!annotation) {
    return null
  }

  function persist(nextAnnotation) {
    setAnnotation(nextAnnotation)
    const saved = getSavedAnnotations()
    saved[step] = nextAnnotation
    window.localStorage.setItem(annotationStorageKey, JSON.stringify(saved))
  }

  function adjustBox(property, amount) {
    const next = cloneAnnotation(annotation)
    const box = next.boxes[selectedBox]
    const minimum = property === 'width' || property === 'height' ? 18 : 0
    box[property] = Math.max(minimum, box[property] + amount)

    if (property === 'x') {
      next.arrow = moveArrowEnd(next.arrow, amount, 0)
    }
    if (property === 'y') {
      next.arrow = moveArrowEnd(next.arrow, 0, amount)
    }

    persist(next)
  }

  function resetAnnotation() {
    const saved = getSavedAnnotations()
    delete saved[step]
    window.localStorage.setItem(annotationStorageKey, JSON.stringify(saved))
    setAnnotation(cloneAnnotation(defaultAnnotations[step]))
    setSelectedBox(0)
  }

  function adjustLabel(property, amount) {
    const next = cloneAnnotation(annotation)
    next.label[property] = Math.max(0, next.label[property] + amount)

    if (property === 'x') {
      next.arrow = moveArrowStart(next.arrow, amount, 0)
    }
    if (property === 'y') {
      next.arrow = moveArrowStart(next.arrow, 0, amount)
    }

    persist(next)
  }

  return (
    <main className="annotation-page">
      <div className="annotation-capture" id="annotation-capture">
        <div className="annotation-heading">
          <span>自动导出图片工具 · 安装图解</span>
          <strong>步骤 {String(step).padStart(2, '0')}</strong>
        </div>
        <AnnotationImage step={step} annotation={annotation} />
        <div className="annotation-footer">
          <h1>{annotation.title}</h1>
          <p>{annotation.text}</p>
        </div>
      </div>
      <aside className="annotation-editor" aria-label="标注微调面板">
        <p className="editor-eyebrow">ANNOTATION EDITOR</p>
        <h2>微调标注</h2>
        <p>使用按钮调整选中框的位置和尺寸。位置移动时，箭头终点会同步跟随。</p>
        {annotation.boxes.length > 1 && (
          <label className="box-picker">
            选择标注框
            <select value={selectedBox} onChange={(event) => setSelectedBox(Number(event.target.value))}>
              {annotation.boxes.map((_, index) => (
                <option value={index} key={index}>标注框 {index + 1}</option>
              ))}
            </select>
          </label>
        )}
        <div className="control-group">
          <span>移动位置（每次 4 px）</span>
          <div className="move-pad">
            <button onClick={() => adjustBox('y', -4)}>↑</button>
            <button onClick={() => adjustBox('x', -4)}>←</button>
            <button onClick={() => adjustBox('y', 4)}>↓</button>
            <button onClick={() => adjustBox('x', 4)}>→</button>
          </div>
        </div>
        <div className="control-group">
          <span>调整尺寸（每次 4 px）</span>
          <div className="size-buttons">
            <button onClick={() => adjustBox('width', -4)}>宽 −</button>
            <button onClick={() => adjustBox('width', 4)}>宽 +</button>
            <button onClick={() => adjustBox('height', -4)}>高 −</button>
            <button onClick={() => adjustBox('height', 4)}>高 +</button>
          </div>
        </div>
        <div className="control-group">
          <span>移动文字标签（每次 4 px）</span>
          <div className="move-pad">
            <button onClick={() => adjustLabel('y', -4)}>↑</button>
            <button onClick={() => adjustLabel('x', -4)}>←</button>
            <button onClick={() => adjustLabel('y', 4)}>↓</button>
            <button onClick={() => adjustLabel('x', 4)}>→</button>
          </div>
        </div>
        <div className="coordinate-readout">
          框：x {annotation.boxes[selectedBox].x} · y {annotation.boxes[selectedBox].y} · 宽 {annotation.boxes[selectedBox].width} · 高 {annotation.boxes[selectedBox].height}<br />
          标签：x {annotation.label.x} · y {annotation.label.y}
        </div>
        <button className="reset-annotation" onClick={resetAnnotation}>重置当前图片</button>
        <small>修改已保存在此浏览器中；返回手册首页并刷新即可查看更新。</small>
      </aside>
    </main>
  )
}

function App() {
  const [activeSection, setActiveSection] = useState('quick-start')
  const scrollAnimationRef = useRef(null)
  const isAutoScrollingRef = useRef(false)
  const annotationStep = Number(new URLSearchParams(window.location.search).get('annotate'))

  useEffect(() => {
    function syncActiveSection() {
      if (isAutoScrollingRef.current) {
        return
      }

      const marker = Math.max(120, window.innerHeight * 0.3)
      let currentSection = sections[0][0]

      sections.forEach(([id]) => {
        const section = document.getElementById(id)
        if (section && section.getBoundingClientRect().top <= marker) {
          currentSection = id
        }
      })

      // 页面底部没有足够的空白让最后一节滚到顶部时，仍高亮最后一节。
      const remainingScroll = document.documentElement.scrollHeight - (window.scrollY + window.innerHeight)
      if (remainingScroll <= 2) {
        currentSection = sections[sections.length - 1][0]
      }

      setActiveSection(currentSection)
    }

    window.addEventListener('scroll', syncActiveSection, { passive: true })
    window.addEventListener('resize', syncActiveSection)
    syncActiveSection()

    return () => {
      window.removeEventListener('scroll', syncActiveSection)
      window.removeEventListener('resize', syncActiveSection)
      if (scrollAnimationRef.current) {
        window.cancelAnimationFrame(scrollAnimationRef.current)
      }
    }
  }, [])

  if (annotationStep) {
    return <AnnotationPage step={annotationStep} />
  }

  function navigateTo(id) {
    setActiveSection(id)
    const section = document.getElementById(id)
    if (!section) {
      return
    }

    if (scrollAnimationRef.current) {
      window.cancelAnimationFrame(scrollAnimationRef.current)
    }
    isAutoScrollingRef.current = false

    const startY = window.scrollY
    const maxScrollY = document.documentElement.scrollHeight - window.innerHeight
    const targetY = Math.max(0, Math.min(maxScrollY, section.getBoundingClientRect().top + startY - 86))

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.scrollTo(0, targetY)
      return
    }

    const duration = 720
    const startedAt = performance.now()
    isAutoScrollingRef.current = true

    function animate(now) {
      const progress = Math.min((now - startedAt) / duration, 1)
      const easedProgress = progress < 0.5
        ? 4 * progress * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 3) / 2

      window.scrollTo(0, startY + (targetY - startY) * easedProgress)

      if (progress < 1) {
        scrollAnimationRef.current = window.requestAnimationFrame(animate)
      } else {
        scrollAnimationRef.current = null
        isAutoScrollingRef.current = false
        setActiveSection(id)
      }
    }

    scrollAnimationRef.current = window.requestAnimationFrame(animate)
  }

  return (
    <div className="site-shell">
      <header className="topbar">
        <a className="brand" href="#top" onClick={() => navigateTo('quick-start')}>
          <span className="brand-mark">AE</span>
          <span>自动导出图片工具</span>
        </a>
        <span className="version">使用手册 · 2026.08</span>
      </header>

      <div className="layout" id="top">
        <aside className="sidebar" aria-label="手册导航">
          <p className="sidebar-label">使用手册</p>
          <nav>
            {sections.map(([id, label], index) => (
              <button
                className={activeSection === id ? 'nav-item active' : 'nav-item'}
                key={id}
                onClick={() => navigateTo(id)}
              >
                <span>{String(index + 1).padStart(2, '0')}</span>
                {label}
              </button>
            ))}
          </nav>
          <div className="sidebar-note">
            <strong>适用版本</strong>
            <span>Photoshop CC 2015 及以上</span>
          </div>
        </aside>

        <main className="content">
          <section className="hero">
            <div className="eyebrow">AUTOMATIC TEXTURE EXPORT</div>
            <h1>保存 PSD，自动导出贴图。</h1>
            <p>
              将指定源目录中的 PSD 自动导出为 TGA、PNG、JPG、BMP 或 TIFF，
              并同步写入一个或多个目标文件夹。
            </p>
            <div className="hero-actions">
              <button className="primary-button" onClick={() => navigateTo('quick-start')}>
                开始使用 <span>↓</span>
              </button>
              <button className="text-button" onClick={() => navigateTo('faq')}>
                查看常见问题
              </button>
            </div>
          </section>

          <section className="section" id="quick-start">
            <div className="section-heading">
              <span>01</span>
              <div>
                <h2>快速开始</h2>
                <p>首次安装只需要完成一次，之后保存符合条件的 PSD 即会自动导出。</p>
              </div>
            </div>
            <ol className="steps">
              <li>
                <b>解压并安装</b>
                <p>将整个 <code>AutoExportTGA</code> 文件夹放在固定位置，关闭 Photoshop 后双击 <code>安装插件.bat</code>。</p>
              </li>
              <li>
                <b>打开设置窗口</b>
                <p>重启 Photoshop，打开 <code>窗口 &gt; 扩展功能 &gt; 自动导出图片插件</code>。</p>
              </li>
              <li>
                <b>保存配置并安装事件</b>
                <p>设置路径与格式后点击“保存设置并安装”。之后按 <code>Ctrl+S</code> 即可自动导出。</p>
              </li>
            </ol>
          </section>

          <section className="section install-guide-section" id="install-guide">
            <div className="section-heading">
              <span>02</span>
              <div>
                <h2>安装图解</h2>
                <p>按下列步骤操作，即可完成插件安装和自动导出设置。</p>
              </div>
            </div>
            <div className="install-steps">
              {installSteps.map((step, index) => (
                <article className="install-step" key={step.image}>
                  <div className="screenshot-frame">
                    <AnnotationImage step={index + 1} />
                  </div>
                  <div className="install-copy">
                    <p className="step-label">STEP {String(index + 1).padStart(2, '0')}</p>
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                    <a className="annotation-edit-link" href={`/?annotate=${index + 1}`} target="_blank" rel="noreferrer">
                      微调这张标注 <span>↗</span>
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="section" id="settings">
            <div className="section-heading">
              <span>03</span>
              <div>
                <h2>设置说明</h2>
                <p>导出规则由多个 PSD 源文件夹、目标文件夹与格式选项共同决定。</p>
              </div>
            </div>
            <div className="setting-grid">
              <article className="setting-card accent">
                <div className="card-icon">↗</div>
                <h3>PSD 源文件夹</h3>
                <p>可添加多个源目录。位于任一源目录或其子目录内、且已保存为 PSD 的文件都会触发自动导出。</p>
                <code>E:/K</code>
                <code>E:/角色贴图</code>
              </article>
              <article className="setting-card accent">
                <div className="card-icon">⇢</div>
                <h3>导出目标文件夹</h3>
                <p>可添加多个目标。每次保存会向每个目标文件夹各导出一份同名贴图。</p>
                <code>E:/cici/tex</code>
                <code>E:/edu/tex</code>
              </article>
            </div>
            <div className="callout">
              <span className="callout-icon">!</span>
              <p><strong>同名文件规则：</strong>目标文件夹已有同名 TGA 时会被更新覆盖；源 PSD 永远不会被覆盖。</p>
            </div>
          </section>

          <section className="section" id="workflow">
            <div className="section-heading">
              <span>04</span>
              <div>
                <h2>保存与导出</h2>
                <p>自动导出只处理临时副本，原 PSD 不会被改名、移动或转成其他格式。</p>
              </div>
            </div>
            <div className="flow">
              <div className="flow-node"><span>PSD</span><small>按 Ctrl+S 保存</small></div>
              <i>→</i>
              <div className="flow-node"><span>副本</span><small>临时处理与转换</small></div>
              <i>→</i>
              <div className="flow-node output"><span>TGA</span><small>写入全部目标目录</small></div>
            </div>
            <div className="format-list">
              {[
                ['TGA', '支持 24 / 32 bit 与 Alpha 通道'],
                ['PNG', '无损导出'],
                ['JPG', '可设置 1–12 质量'],
                ['BMP / TIFF', '按格式选项导出'],
              ].map(([format, detail]) => (
                <div className="format-row" key={format}>
                  <b>{format}</b><span>{detail}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="section" id="uv">
            <div className="section-heading">
              <span>05</span>
              <div>
                <h2>UV 图层</h2>
                <p>可在导出时暂时隐藏名称包含 <code>UV</code> 的图层或图层组。</p>
              </div>
            </div>
            <div className="two-column">
              <article>
                <h3>推荐命名</h3>
                <p>将 UV 放在顶层组，并精确命名为 <code>UV</code>，可获得更快的识别速度。</p>
              </article>
              <article>
                <h3>安全处理</h3>
                <p>UV 隐藏操作只发生在导出副本中。原 PSD 的图层可见性保持不变。</p>
              </article>
            </div>
          </section>

          <section className="section" id="shortcuts">
            <div className="section-heading">
              <span>06</span>
              <div>
                <h2>UV 快捷键</h2>
                <p>一键切换当前 PSD 中顶层 UV 图层或图层组的显示状态。</p>
              </div>
            </div>
            <div className="shortcut-panel">
              <div>
                <span className="shortcut-label">设置方式</span>
                <h3>设置 UV 原生快捷键</h3>
                <p>点击插件中的设置按钮，按下想使用的组合键。若与已有命令冲突，会自动替换原绑定。</p>
              </div>
              <kbd>F2</kbd>
            </div>
            <p className="muted">快捷键修改的是当前 Photoshop 版本的默认方案。设置后完全关闭并重开 Photoshop。</p>
          </section>

          <section className="section faq-section" id="faq">
            <div className="section-heading">
              <span>07</span>
              <div>
                <h2>常见问题</h2>
                <p>排查自动导出时，先确认下面三项。</p>
              </div>
            </div>
            <details open>
              <summary>为什么保存后没有导出？</summary>
              <p>确认 PSD 已保存到源文件夹内，格式为 PSD，并且在设置窗口点击过“保存设置并安装”。</p>
            </details>
            <details>
              <summary>为什么原 PSD 不会被替换？</summary>
              <p>导出使用临时副本完成格式转换与写入，完成后副本会关闭且不保存。原文件不会被改变。</p>
            </details>
            <details>
              <summary>为什么目标目录里没有想要的文件？</summary>
              <p>检查目标目录是否仍在列表中；多目标路径需逐条保留，保存时会同时导出。</p>
            </details>
          </section>
        </main>
      </div>
    </div>
  )
}

export default App
