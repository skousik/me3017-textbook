% Reduce Example 2 with block diagram algebra and check its poles.
% ME 3017, Unit 4. Uses the Control System Toolbox (tf, feedback, pole).
s = tf("s");

upper = feedback(1/s, 3);                 % (1/s)/(1 + 3/s) = 1/(s + 3)
G = minreal(feedback(upper, s*(s + 1)))   % lower loop, after moving its branch point past 1/s
disp("poles:"); disp(pole(G));
