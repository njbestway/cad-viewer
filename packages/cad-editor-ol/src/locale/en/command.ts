export default {
  ACAD: {
    hatch: {
      description: 'Creates hatch fills with a ribbon-based contextual workflow'
    },
    layer: {
      description: 'Layer properties manager'
    },
    md: {
      description: 'Opens the Missing / External Resources palette for fonts, images, and xrefs'
    },
    xref: {
      description: 'Opens the Missing / External Resources palette on the Xrefs tab'
    },
    properties: {
      description: 'Entity properties palette'
    },
    find: {
      description: 'Opens the Find palette to search text, multiline text, attributes and text in blocks, dimensions, leaders and tables across layouts'
    },
    countlist: {
      description: 'Opens the Count palette to display and manage counted blocks'
    },
    mem: {
      description: 'Opens the Memory profile palette to analyze drawing memory usage'
    },
    pttype: {
      description: 'Specifies the display style and size of point objects'
    },
    qselect: {
      description: 'Creates a selection set by filtering objects with type and property conditions'
    },
    units: {
      description: 'Sets linear and angular unit formats, precision, angle direction, and insertion scaling units'
    },
    style: {
      description: 'Creates, modifies, or specifies text styles for text and multiline text'
    },
    mleaderstyle: {
      description: 'Creates and modifies multileader styles for multileader objects'
    },
    attedit: {
      description: 'Edits attribute values and display properties of a block reference'
    },
    bsearch: {
      description: 'Smart Blocks: finds identical geometry and converts it into blocks',
      prompt: 'Select objects to search for'
    },
    bdetect: {
      description: 'Smart Blocks: finds repeated objects in the drawing and converts them into blocks'
    },
    attdef: {
      description: 'Creates an attribute definition for a block'
    },
    classicgroup: {
      description: 'Opens the Object Grouping dialog to create and manage groups'
    },
    matchprop: {
      description: 'Applies the properties of a selected source object to destination objects',
      writeRequired: 'Open the drawing in edit mode to use MATCHPROP',
      sourcePrompt: 'Select source object: ',
      destPrompt: 'Select destination object(s) or [Settings]: ',
      settingsKeyword: 'Settings',
      applied: 'Properties applied to {count} object(s)'
    },
    purge: {
      description: 'Removes unused items such as block definitions, layers, linetypes, text styles and dimension styles',
      writeRequired: 'Open the drawing in edit mode to use PURGE'
    },
    layerstate: {
      description: 'Saves, restores and manages named layer states'
    },
    selectsimilar: {
      description: 'Selects all objects of the same type and layer as the selected objects',
      prompt: 'Select objects to match: ',
      selected: '{count} similar object(s) selected'
    },
    centermark: {
      description: 'Creates center marks at the centers of selected circles and arcs',
      writeRequired: 'Open the drawing in edit mode to use CENTERMARK',
      prompt: 'Select circles or arcs: ',
      none: 'No circles or arcs in the selection',
      created: '{count} center mark(s) created'
    },
    centerline: {
      description: 'Creates a center line between two circles, arcs or parallel lines',
      writeRequired: 'Open the drawing in edit mode to use CENTERLINE',
      prompt: 'Select two circles, arcs or parallel lines: ',
      needTwo: 'Select exactly two objects',
      created: 'Center line created',
      invalid: 'The selection must be two circles/arcs or two parallel lines'
    },
    break: {
      description: 'Breaks an object at two points, removing the portion between them',
      writeRequired: 'Open the drawing in edit mode to use BREAK',
      promptSelect: 'Select object to break: ',
      invalidCurve: 'The selected object is not a breakable curve',
      lockedLayer: 'The object is on a locked layer',
      promptSecond: 'Specify second break point or',
      firstPoint: 'First point',
      promptFirst: 'Specify first break point: ',
      promptSecondPoint: 'Specify second break point: ',
      done: 'Object broken',
      noop: 'The break points do not remove any portion of the object'
    },
    lengthen: {
      description: 'Changes the length of objects and the included angle of arcs',
      writeRequired: 'Open the drawing in edit mode to use LENGTHEN',
      promptSelect: 'Select an object or',
      promptSelectObject: 'Select an object to lengthen: ',
      invalidCurve: 'The selected object is not a lengthenable curve',
      lockedLayer: 'The object is on a locked layer',
      closedCurve: 'Closed objects cannot be lengthened',
      modeDelta: 'DElta',
      modePercent: 'Percent',
      modeTotal: 'Total',
      promptDelta: 'Enter delta length: ',
      promptPercent: 'Enter percentage length: ',
      promptTotal: 'Specify total length: ',
      done: 'Object lengthened',
      failed: 'The object cannot be lengthened to the requested value'
    },
    divide: {
      description: 'Places point objects at equal intervals along an object',
      writeRequired: 'Open the drawing in edit mode to use DIVIDE',
      promptSelect: 'Select object to divide: ',
      invalidCurve: 'The selected object is not a curve',
      lockedLayer: 'The object is on a locked layer',
      promptSegments: 'Enter number of segments: ',
      done: '{count} point(s) placed'
    },
    measure: {
      description: 'Places point objects at measured intervals along an object',
      writeRequired: 'Open the drawing in edit mode to use MEASURE',
      promptSelect: 'Select object to measure: ',
      invalidCurve: 'The selected object is not a curve',
      lockedLayer: 'The object is on a locked layer',
      promptDistance: 'Specify length of segment: ',
      tooMany: 'The segment length would create too many points',
      done: '{count} point(s) placed'
    },
    align: {
      description: 'Aligns objects with other objects in 2D',
      writeRequired: 'Open the drawing in edit mode to use ALIGN',
      promptSelect: 'Select objects: ',
      promptSrc1: 'Specify first source point: ',
      promptDst1: 'Specify first destination point: ',
      promptSrc2: 'Specify second source point or press ENTER to continue: ',
      promptDst2: 'Specify second destination point: ',
      promptScale: 'Scale objects based on alignment points?',
      yes: 'Yes',
      no: 'No',
      done: 'Objects aligned',
      degenerate: 'The source points must not coincide'
    },
    filter: {
      description: 'Filters objects by multiple property conditions to create a selection set'
    },
    addselected: {
      description: 'Creates a new object of the same type and layer as the selected object',
      writeRequired: 'Open the drawing in edit mode to use ADDSELECTED',
      prompt: 'Select source object: ',
      unsupported: "Objects of type \"{type}\" cannot be created with ADDSELECTED"
    },
    draworder: {
      description: 'Changes the display order of objects, moving them in front of or behind other objects',
      writeRequired: 'Open the drawing in edit mode to use DRAWORDER',
      promptSelect: 'Select objects: ',
      promptMode: 'Enter object ordering option',
      front: 'Front',
      back: 'Back',
      above: 'Above object',
      under: 'Under object',
      promptReference: 'Select reference object: ',
      done: 'Draw order changed for {count} object(s)'
    },
    boundary: {
      description: 'Creates a closed polyline from the boundary enclosing an internal point',
      writeRequired: 'Open the drawing in edit mode to use BOUNDARY',
      promptPoint: 'Specify internal point: ',
      noBoundary: 'No boundary could be found around the picked point',
      done: '{count} boundary polyline(s) created'
    },
    overkill: {
      description: 'Deletes duplicate or fully overlapping objects',
      writeRequired: 'Open the drawing in edit mode to use OVERKILL',
      promptSelect: 'Select objects: ',
      none: 'No duplicate objects found',
      done: '{count} duplicate object(s) deleted'
    },
    quickproperties: {
      description: 'Toggles the compact floating properties panel for the current selection'
    },
    activityinsights: {
      description: 'Opens the Activity Insights palette with a timeline of commands and drawing changes'
    },
    bedit: {
      description: 'Opens the block editor to modify a block definition',
      writeRequired: 'Open the drawing in edit mode to use BEDIT',
      prompt: 'Select block reference: ',
      notBlock: 'The selected object is not a block reference',
      notFound: 'Block definition not found',
      protected: 'This block definition cannot be edited',
      alreadyEditing: 'A block editor session is already open',
      started: "Editing block \"{name}\" — save or discard from the editor bar"
    },
    dataextraction: {
      description: 'Extracts object quantities and properties to an Excel or CSV table'
    }
  },
  USER: {}
}
